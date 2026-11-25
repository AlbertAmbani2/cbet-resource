import { Router } from 'express'
import { getResourceAnalytics } from '../controllers/analyticsController.js'

const router = Router()

router.get('/resources/:resourceId', getResourceAnalytics)

export default router
