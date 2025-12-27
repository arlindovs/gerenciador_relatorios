import { v4 as uuidv4 } from 'uuid';
import { clientRepository } from '../repositories/ClientRepository';
import { CreateClientDTO, UpdateClientDTO, ClientDTO } from '../dtos';
import { ConflictError, NotFoundError } from '../../../shared/errors/AppError';
import { auditLog } from '../../../shared/infra/http/middlewares/auditMiddleware';

export class ClientService {
    async createClient(data: CreateClientDTO, userId: number): Promise<ClientDTO> {
        // Generate client key if not provided
        const clientKey = data.clientKey || this.generateClientKey();

        // Check if key already exists
        const existing = await clientRepository.findByKey(clientKey);
        if (existing) {
            throw new ConflictError('Client key already exists');
        }

        const client = await clientRepository.create({
            ...data,
            clientKey,
        });

        await auditLog(userId, {
            action: 'CREATE_CLIENT',
            entityType: 'client',
            entityId: client.id,
            details: { name: data.name, clientKey },
        });

        return client;
    }

    async getAllClients(): Promise<ClientDTO[]> {
        return clientRepository.findAll();
    }

    async getClientById(id: number): Promise<ClientDTO> {
        const client = await clientRepository.findById(id);
        if (!client) {
            throw new NotFoundError('Client not found');
        }
        return client;
    }

    async getClientByKey(clientKey: string): Promise<ClientDTO> {
        const client = await clientRepository.findByKey(clientKey);
        if (!client) {
            throw new NotFoundError('Client not found');
        }
        return client;
    }

    async updateClient(id: number, data: UpdateClientDTO, userId: number): Promise<ClientDTO> {
        const client = await clientRepository.findById(id);
        if (!client) {
            throw new NotFoundError('Client not found');
        }

        const updated = await clientRepository.update(id, data);

        await auditLog(userId, {
            action: 'UPDATE_CLIENT',
            entityType: 'client',
            entityId: id,
            details: data as Record<string, unknown>,
        });

        return updated!;
    }

    async deactivateClient(id: number, userId: number): Promise<void> {
        const client = await clientRepository.findById(id);
        if (!client) {
            throw new NotFoundError('Client not found');
        }

        await clientRepository.delete(id);

        await auditLog(userId, {
            action: 'DEACTIVATE_CLIENT',
            entityType: 'client',
            entityId: id,
        });
    }

    private generateClientKey(): string {
        // Generate a readable key like "CLI-XXXXXXXX"
        return `CLI-${uuidv4().split('-')[0].toUpperCase()}`;
    }
}

export const clientService = new ClientService();
