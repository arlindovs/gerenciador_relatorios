import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../../../config/env';
import { chatRepository } from '../repositories/chatRepository';
import { logger } from '../../../shared/utils/logger';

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

export class ChatService {
    private genAI: GoogleGenerativeAI | null = null;

    constructor() {
        const apiKey = env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            logger.info('✅ Gemini AI initialized');
        } else {
            logger.warn('⚠️ GEMINI_API_KEY not configured - AI Chat will not work');
        }
    }

    /**
     * Processa uma mensagem do usuário e retorna resposta da IA
     */
    async processMessage(userMessage: string, conversationHistory: ChatMessage[] = []): Promise<ChatResponse> {
        if (!this.genAI) {
            return {
                message: 'O chat com IA não está configurado. Por favor, configure a GEMINI_API_KEY.',
            };
        }

        try {
            // Extrair palavras-chave da mensagem para busca
            const keywords = this.extractKeywords(userMessage);

            // Buscar relatórios relevantes no banco de dados (RAG)
            const reports = await chatRepository.searchReports(keywords);
            const stats = await chatRepository.getReportStats();

            // Verificar se é uma pergunta sobre cliente específico
            const clientMatch = userMessage.match(/cliente\s+(\w+)/i);
            let clientReports: typeof reports = [];
            if (clientMatch) {
                clientReports = await chatRepository.getReportsByClient(clientMatch[1]);
            }

            // Construir contexto para a IA
            const context = this.buildContext(reports, stats, clientReports);

            // Construir prompt com contexto
            const prompt = `Você é um assistente especializado em ajudar usuários a encontrar relatórios no sistema de gerenciamento de relatórios.

CONTEXTO DO SISTEMA:
${context}

INSTRUÇÕES:
- Responda sempre em português brasileiro
- Seja objetivo e direto nas respostas
- Quando mencionar relatórios, inclua informações relevantes como nome, versão e descrição
- Se não encontrar relatórios relevantes, sugira ao usuário refinar a busca
- Use formatação com bullet points para listar relatórios
- Mencione o tipo do relatório (global ou exclusivo) quando relevante

Pergunta do usuário: ${userMessage}`;

            // Usar o modelo gemini-2.0-flash-exp
            const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

            const result = await model.generateContent(prompt);
            const response = await result.response;
            const aiMessage = response.text() || 'Desculpe, não consegui processar sua pergunta.';

            return {
                message: aiMessage,
                relatedReports: reports.slice(0, 5).map(r => ({
                    id: r.id,
                    name: r.name,
                    description: r.description,
                    type: r.type,
                    latestVersion: r.latestVersion,
                })),
            };
        } catch (error) {
            logger.error('Error processing chat message:', error);

            // Tentar extrair mensagem de erro útil
            const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
            return {
                message: `Desculpe, ocorreu um erro ao processar sua mensagem: ${errorMessage}`,
            };
        }
    }

    /**
     * Extrai palavras-chave relevantes da mensagem do usuário
     */
    private extractKeywords(message: string): string[] {
        // Remover palavras comuns e pontuação
        const stopWords = [
            'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'da', 'do', 'das', 'dos',
            'em', 'na', 'no', 'nas', 'nos', 'para', 'por', 'com', 'sem', 'sob', 'sobre',
            'que', 'qual', 'quais', 'como', 'quando', 'onde', 'quem', 'porque', 'porquê',
            'é', 'são', 'está', 'estão', 'tem', 'têm', 'foi', 'foram', 'ser', 'ter', 'estar',
            'eu', 'você', 'ele', 'ela', 'nós', 'eles', 'elas', 'me', 'meu', 'minha', 'seu', 'sua',
            'esse', 'essa', 'este', 'esta', 'isso', 'isto', 'aquele', 'aquela', 'aquilo',
            'e', 'ou', 'mas', 'porém', 'contudo', 'todavia', 'entretanto',
            'sim', 'não', 'muito', 'pouco', 'mais', 'menos', 'bem', 'mal',
            'quero', 'preciso', 'buscar', 'encontrar', 'procurar', 'listar', 'mostrar', 'ver',
            'relatório', 'relatorios', 'relatórios', 'report', 'reports'
        ];

        const words = message
            .toLowerCase()
            .replace(/[^\w\sáàâãéèêíìîóòôõúùûç]/g, ' ')
            .split(/\s+/)
            .filter(word => word.length > 2 && !stopWords.includes(word));

        return [...new Set(words)]; // Remove duplicatas
    }

    /**
     * Constrói contexto para a IA baseado nos dados encontrados
     */
    private buildContext(
        reports: Array<{ id: number; name: string; description: string | null; type: string; latestVersion: string | null; changelog: string | null; clientNames: string | null }>,
        stats: { totalReports: number; globalReports: number; exclusiveReports: number; totalClients: number },
        clientReports: Array<{ id: number; name: string; description: string | null; type: string; latestVersion: string | null; changelog: string | null; clientNames: string | null }>
    ): string {
        let context = `ESTATÍSTICAS DO SISTEMA:
- Total de relatórios: ${stats.totalReports}
- Relatórios globais: ${stats.globalReports}
- Relatórios exclusivos: ${stats.exclusiveReports}
- Total de clientes ativos: ${stats.totalClients}

`;

        if (reports.length > 0) {
            context += `RELATÓRIOS ENCONTRADOS (${reports.length}):\n`;
            for (const report of reports) {
                context += `- ${report.name} (ID: ${report.id})
  Tipo: ${report.type}
  Versão: ${report.latestVersion || 'Sem versão'}
  Descrição: ${report.description || 'Sem descrição'}
  ${report.clientNames ? `Clientes: ${report.clientNames}` : ''}
  ${report.changelog ? `Changelog: ${report.changelog.substring(0, 100)}...` : ''}
`;
            }
        } else {
            context += 'NENHUM RELATÓRIO ENCONTRADO COM OS TERMOS BUSCADOS.\n';
        }

        if (clientReports.length > 0) {
            context += `\nRELATÓRIOS DO CLIENTE MENCIONADO (${clientReports.length}):\n`;
            for (const report of clientReports) {
                context += `- ${report.name}: ${report.description || 'Sem descrição'}\n`;
            }
        }

        return context;
    }

    /**
     * Retorna sugestões de perguntas para o usuário
     */
    getSuggestions(): string[] {
        return [
            'Quais relatórios de venda existem?',
            'Mostre os relatórios mais recentes',
            'Quais relatórios são globais?',
            'Buscar relatórios de nota fiscal',
            'Quais relatórios estão disponíveis para o cliente X?',
        ];
    }
}

export const chatService = new ChatService();
