import { Router } from 'express';
import { auditController } from './controllers/AuditController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// All routes require authentication and admin/support role
router.use(authMiddleware);
router.use(requireRole('admin', 'support'));

router.get('/logs', (req, res, next) => auditController.getLogs(req, res, next));
router.get('/logs/report/:reportId', (req, res, next) => auditController.getReportLogs(req, res, next));
router.get('/logs/client/:clientId', (req, res, next) => auditController.getClientLogs(req, res, next));

export { router as auditRoutes };
