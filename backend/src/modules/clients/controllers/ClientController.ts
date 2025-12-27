import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { clientService } from '../services/ClientService';
import { ValidationError } from '../../../shared/errors/AppError';

const createClientSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    clientKey: z.string().optional(),
    platformType: z.string().optional(),
    activeVersion: z.string().optional(),
    observations: z.string().optional(),
});

const updateClientSchema = z.object({
    name: z.string().min(1).optional(),
    isActive: z.boolean().optional(),
    platformType: z.string().optional(),
    activeVersion: z.string().optional(),
    observations: z.string().optional(),
});

export class ClientController {
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const validation = createClientSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const client = await clientService.createClient(validation.data, req.user!.userId);

            res.status(201).json({
                success: true,
                data: client,
            });
        } catch (error) {
            next(error);
        }
    }

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const clients = await clientService.getAllClients();

            res.json({
                success: true,
                data: clients,
            });
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid client ID');
            }

            const client = await clientService.getClientById(id);

            res.json({
                success: true,
                data: client,
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid client ID');
            }

            const validation = updateClientSchema.safeParse(req.body);
            if (!validation.success) {
                throw new ValidationError(validation.error.issues[0].message);
            }

            const client = await clientService.updateClient(id, validation.data, req.user!.userId);

            res.json({
                success: true,
                data: client,
            });
        } catch (error) {
            next(error);
        }
    }

    async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const id = parseInt(req.params.id, 10);
            if (isNaN(id)) {
                throw new ValidationError('Invalid client ID');
            }

            await clientService.deactivateClient(id, req.user!.userId);

            res.json({
                success: true,
                message: 'Client deactivated successfully',
            });
        } catch (error) {
            next(error);
        }
    }
}

export const clientController = new ClientController();
