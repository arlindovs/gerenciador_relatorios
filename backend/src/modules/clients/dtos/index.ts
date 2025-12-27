export interface CreateClientDTO {
    name: string;
    clientKey?: string; // Auto-generated if not provided
    platformType?: string;
    activeVersion?: string;
    observations?: string;
}

export interface ClientDTO {
    id: number;
    name: string;
    clientKey: string;
    platformType: string | null;
    activeVersion: string | null;
    observations: string | null;
    isActive: boolean;
    createdAt: Date;
}

export interface UpdateClientDTO {
    name?: string;
    isActive?: boolean;
    platformType?: string;
    activeVersion?: string;
    observations?: string;
}
