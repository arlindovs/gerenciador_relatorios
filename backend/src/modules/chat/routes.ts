import { Router } from 'express';
import { chatController } from './controllers/chatController';
import { authMiddleware } from '../../shared/infra/http/middlewares/authMiddleware';

const router = Router();

// All chat routes require authentication
router.use(authMiddleware);

// POST /api/chat/message - Send message and get AI response
router.post('/message', (req, res, next) => chatController.sendMessage(req, res, next));

// GET /api/chat/suggestions - Get question suggestions
router.get('/suggestions', (req, res, next) => chatController.getSuggestions(req, res, next));

export { router as chatRoutes };
