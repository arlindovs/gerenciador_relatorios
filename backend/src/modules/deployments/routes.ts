import { Router } from 'express';
import { deploymentController } from './controllers/DeploymentController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// All routes require authentication and support/admin role
router.use(authMiddleware);
router.use(requireRole('support', 'admin'));

// Deploy to specific clients
router.post('/', (req, res, next) => deploymentController.deploy(req, res, next));

// Deploy globally
router.post('/global', (req, res, next) => deploymentController.deployGlobal(req, res, next));

// Rollback
router.post('/rollback', (req, res, next) => deploymentController.rollback(req, res, next));

// Get client deployments
router.get('/client/:clientKey', (req, res, next) => deploymentController.getClientDeployments(req, res, next));

// Get report deployments
router.get('/report/:reportId', (req, res, next) => deploymentController.getReportDeployments(req, res, next));

// Remove deployment
router.delete('/:id', (req, res, next) => deploymentController.remove(req, res, next));

export { router as deploymentRoutes };
