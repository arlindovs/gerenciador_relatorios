import { Router } from 'express';
import { authController, userController } from './controllers/AuthController';
import { authMiddleware, requireRole } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// Public routes
router.post('/login', (req, res, next) => authController.login(req, res, next));
router.post('/refresh', (req, res, next) => authController.refresh(req, res, next));

// Protected routes
router.get('/me', authMiddleware, (req, res, next) => authController.me(req, res, next));
router.post('/change-password', authMiddleware, (req, res, next) => authController.changePassword(req, res, next));

// Admin only routes - User CRUD
router.post('/users', authMiddleware, requireRole('admin'), (req, res, next) => userController.create(req, res, next));
router.get('/users', authMiddleware, requireRole('admin'), (req, res, next) => userController.list(req, res, next));
router.get('/users/:id', authMiddleware, requireRole('admin'), (req, res, next) => userController.getById(req, res, next));
router.put('/users/:id', authMiddleware, requireRole('admin'), (req, res, next) => userController.update(req, res, next));
router.delete('/users/:id', authMiddleware, requireRole('admin'), (req, res, next) => userController.delete(req, res, next));

export { router as authRoutes };
