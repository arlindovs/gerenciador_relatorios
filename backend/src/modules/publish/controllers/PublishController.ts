import { Request, Response } from 'express';
import { publishService } from '../services/PublishService';
import { logger } from '../../../shared/utils/logger';
import type { PublishRequestDTO } from '../dtos';

export class PublishController {
    async publish(req: Request, res: Response): Promise<void> {
        try {
            const data: PublishRequestDTO = req.body;
            const userId = req.user?.userId;

            if (!userId) {
                res.status(401).json({ error: 'Usuário não autenticado' });
                return;
            }

            if (!data.reportIds || data.reportIds.length === 0) {
                res.status(400).json({ error: 'Nenhum relatório selecionado' });
                return;
            }

            if (!data.clientKeys || data.clientKeys.length === 0) {
                res.status(400).json({ error: 'Nenhuma chave de cliente informada' });
                return;
            }

            const result = await publishService.publish(data, userId);
            res.json(result);
        } catch (error) {
            logger.error('Publish failed:', error);
            res.status(500).json({
                error: 'Falha ao publicar',
                details: error instanceof Error ? error.message : 'Erro desconhecido'
            });
        }
    }
}

export const publishController = new PublishController();
