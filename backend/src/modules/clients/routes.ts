import { Router } from 'express';
import { clientController } from './controllers/ClientController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Read routes - accessible by all roles including QA
router.get('/', requireRole('support', 'admin', 'developer', 'qa'), (req, res, next) => clientController.list(req, res, next));
router.get('/:id', requireRole('support', 'admin', 'developer', 'qa'), (req, res, next) => clientController.getById(req, res, next));

// Write routes - restricted to support/admin/developer
router.post('/', requireRole('support', 'admin', 'developer'), (req, res, next) => clientController.create(req, res, next));
router.put('/:id', requireRole('support', 'admin', 'developer'), (req, res, next) => clientController.update(req, res, next));
router.delete('/:id', requireRole('support', 'admin'), (req, res, next) => clientController.delete(req, res, next));

export { router as clientRoutes };
