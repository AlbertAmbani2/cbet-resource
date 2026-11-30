import { Request, Response } from 'express'
import { query } from '../db.js'

export async function getResourceAnalytics(req: Request, res: Response): Promise<void> {
  try {
    const { resourceId } = req.params

    if (!resourceId) {
      res.status(400).json({ error: 'resourceId is required' })
      return
    }

    const result = await query(
      `
      SELECT
        id,
        title,
        download_count,
        last_downloaded,
        rating,
        approval_date
      FROM resources
      WHERE id = $1
      `,
      [resourceId]
    )

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Resource not found' })
      return
    }

    const resource = result.rows[0]

    res.json({
      success: true,
      data: {
        resourceId: resource.id,
        title: resource.title,
        downloadCount: resource.download_count,
        lastDownloaded: resource.last_downloaded,
        rating: resource.rating,
        approvalDate: resource.approval_date
      }
    })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('[Analytics] Get analytics error:', errorMessage)
    res.status(500).json({
      error: 'Failed to fetch analytics',
      details: errorMessage
    })
  }
}
