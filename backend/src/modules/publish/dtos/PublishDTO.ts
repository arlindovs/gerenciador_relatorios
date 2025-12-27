export interface PublishRequestDTO {
    reportIds?: number[];
    applicationIds?: number[];  // IDs das aplicações a publicar
    versionIds?: number[];  // Optional: specific versions to publish
    clientKeys: string[];   // Keys dos clientes (ou ['todos'] para global)
    description?: string;   // Descrição opcional
}

export interface PublishResultDTO {
    success: boolean;
    fileName: string;
    hashCode: string;
    publishedAt: Date;
    clientKeys: string[];
    filesPublished: string[];
}
