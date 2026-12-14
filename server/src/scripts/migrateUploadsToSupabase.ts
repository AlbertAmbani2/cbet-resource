import path from 'node:path';
import { readFile } from 'node:fs/promises';
import dotenv from 'dotenv';
import { closePool, query } from '../db.js';
import { ALLOWED_UPLOAD_TYPES, UPLOAD_DIR } from '../config/upload.js';
import { getSupabaseStorage, MATERIALS_BUCKET } from '../config/storage.js';

dotenv.config();

interface LegacyResourceRow {
  id: string;
  title: string;
  file_url: string;
}

function getContentType(fileName: string): string {
  const extension = path.extname(fileName).toLowerCase();
  return ALLOWED_UPLOAD_TYPES[extension] ?? 'application/octet-stream';
}

async function migrateUploadsToSupabase(): Promise<void> {
  const result = await query(
    `SELECT id, title, file_url
     FROM resources
     WHERE file_url LIKE '/uploads/%'
     ORDER BY created_at ASC`
  );

  const rows = result.rows as LegacyResourceRow[];
  console.log(`[MigrateStorage] Found ${rows.length} legacy resource(s).`);

  if (rows.length === 0) {
    console.log('[MigrateStorage] Nothing to migrate.');
    return;
  }

  let migrated = 0;
  let missing = 0;
  let failed = 0;

  const storage = getSupabaseStorage().storage.from(MATERIALS_BUCKET);

  for (const row of rows) {
    const legacyName = path.basename(row.file_url);
    const localPath = path.resolve(UPLOAD_DIR, legacyName);

    if (!localPath.startsWith(`${UPLOAD_DIR}${path.sep}`)) {
      failed += 1;
      console.error(`[MigrateStorage] Invalid legacy path for ${row.id}: ${row.file_url}`);
      continue;
    }

    let buffer: Buffer;
    try {
      buffer = await readFile(localPath);
    } catch {
      missing += 1;
      console.warn(`[MigrateStorage] Missing local file for ${row.id} (${row.title}): ${localPath}`);
      continue;
    }

    const extension = path.extname(legacyName).toLowerCase();
    const objectPath = `resources/${row.id}/${legacyName || `${row.id}${extension}`}`;
    const contentType = getContentType(legacyName);

    const { error: uploadError } = await storage.upload(objectPath, buffer, {
      contentType,
      upsert: false,
    });

    if (uploadError) {
      if (uploadError.message.toLowerCase().includes('already exists')) {
        console.warn(`[MigrateStorage] Object already exists, updating DB only: ${objectPath}`);
      } else {
        failed += 1;
        console.error(`[MigrateStorage] Upload failed for ${row.id}: ${uploadError.message}`);
        continue;
      }
    }

    try {
      await query('UPDATE resources SET file_url = $1, updated_at = NOW() WHERE id = $2', [objectPath, row.id]);
      migrated += 1;
      console.log(`[MigrateStorage] Migrated ${row.id} -> ${objectPath}`);
    } catch (dbError) {
      failed += 1;
      console.error(
        `[MigrateStorage] DB update failed for ${row.id}:`,
        dbError instanceof Error ? dbError.message : dbError
      );
    }
  }

  console.log(`[MigrateStorage] Done. migrated=${migrated} missing=${missing} failed=${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

migrateUploadsToSupabase()
  .catch(error => {
    console.error('[MigrateStorage] Fatal error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool().catch(() => undefined);
  });