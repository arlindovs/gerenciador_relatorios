import { Router } from 'express';
import { publishController } from './controllers/PublishController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Publish route - admin/developer only
router.post(
    '/',
    requireRole('developer', 'admin'),
    (req, res) => publishController.publish(req, res)
);

export { router as publishRoutes };
