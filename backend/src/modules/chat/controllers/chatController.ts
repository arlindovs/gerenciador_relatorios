import { Request, Response, NextFunction } from 'express';
import { chatService } from '../services/chatService';

interface AuthRequest extends Request {
    userId?: number;
}

export class ChatController {
    /**
     * POST /api/chat/message
     * Processa uma mensagem do usuário e retorna resposta da IA
     */
    async sendMessage(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
        try {
            const { message, history } = req.body;

            if (!message || typeof message !== 'string') {
                res.status(400).json({
                    success: false,
                    error: 'Mensagem é obrigatória',
                });
                return;
            }

            const response = await chatService.processMessage(message, history || []);

            res.json({
                success: true,
                data: response,
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/chat/suggestions
     * Retorna sugestões de perguntas para o usuário
     */
    async getSuggestions(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
        try {
            const suggestions = chatService.getSuggestions();

            res.json({
                success: true,
                data: suggestions,
            });
        } catch (error) {
            next(error);
        }
    }
}

export const chatController = new ChatController();
