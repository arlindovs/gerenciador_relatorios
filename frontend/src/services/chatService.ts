import { api } from './api';

interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

interface ChatResponse {
    message: string;
    relatedReports?: Array<{
        id: number;
        name: string;
        description: string | null;
        type: string;
        latestVersion: string | null;
    }>;
}

export const chatService = {
    /**
     * Envia uma mensagem para o chat e recebe resposta da IA
     */
    async sendMessage(message: string, history: ChatMessage[] = []): Promise<ChatResponse> {
        const response = await api.post('/chat/message', { message, history });
        return response.data.data;
    },

    /**
     * Obtém sugestões de perguntas
     */
    async getSuggestions(): Promise<string[]> {
        const response = await api.get('/chat/suggestions');
        return response.data.data;
    },
};
