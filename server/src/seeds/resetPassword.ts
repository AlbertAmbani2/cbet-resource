import { query, closePool } from '../db.js';
import { hashPassword, validatePasswordStrength } from '../passwordHelper.js';

async function resetPassword() {
  const [email, newPassword] = process.argv.slice(2);

  if (!email || !newPassword) {
    console.error('❌ Usage: npm run reset:password -- <email> <newPassword>');
    process.exit(1);
  }

  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    console.error(`❌ ${strengthError}`);
    process.exit(1);
  }

  try {
    const hash = await hashPassword(newPassword);
    const result = await query(
      `UPDATE trainers
       SET password = $1, updated_at = NOW()
       WHERE email = $2
       RETURNING full_name, email`,
      [hash, email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      console.error(`❌ No trainer found with email: ${email}`);
      process.exit(1);
    }

    const trainer = result.rows[0];
    console.log(`✅ Password reset for ${trainer.full_name} <${trainer.email}>`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Password reset failed:', error);
    process.exit(1);
  } finally {
    await closePool();
  }
}

resetPassword();
