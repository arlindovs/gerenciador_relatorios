import React, { useState, useRef, useEffect } from 'react';
import { chatService } from '../services/chatService';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    relatedReports?: Array<{
        id: number;
        name: string;
        description: string | null;
        type: string;
        latestVersion: string | null;
    }>;
}

interface AIChatWindowProps {
    isOpen: boolean;
    onClose: () => void;
}

const AIChatWindow: React.FC<AIChatWindowProps> = ({ isOpen, onClose }) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Load suggestions when component mounts
        const loadSuggestions = async () => {
            try {
                const data = await chatService.getSuggestions();
                setSuggestions(data);
            } catch (error) {
                console.error('Failed to load suggestions:', error);
            }
        };

        if (isOpen && messages.length === 0) {
            loadSuggestions();
        }
    }, [isOpen, messages.length]);

    useEffect(() => {
        // Scroll to bottom when new messages arrive
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSendMessage = async (messageText?: string) => {
        const text = messageText || input.trim();
        if (!text || isLoading) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: text,
        };

        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const history = messages.map(m => ({
                role: m.role,
                content: m.content,
            }));

            const response = await chatService.sendMessage(text, history);

            const assistantMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: response.message,
                relatedReports: response.relatedReports,
            };

            setMessages(prev => [...prev, assistantMessage]);
        } catch (error) {
            console.error('Failed to send message:', error);
            const errorMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.',
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="ai-chat-window">
            <div className="ai-chat-header">
                <div className="ai-chat-header-title">
                    <span className="ai-chat-icon">🤖</span>
                    <span>Assistente de Relatórios</span>
                </div>
                <button className="ai-chat-close" onClick={onClose}>
                    ✕
                </button>
            </div>

            <div className="ai-chat-messages">
                {messages.length === 0 && (
                    <div className="ai-chat-welcome">
                        <div className="ai-chat-welcome-icon">💡</div>
                        <h3>Como posso ajudar?</h3>
                        <p>Pergunte-me sobre os relatórios do sistema.</p>

                        {suggestions.length > 0 && (
                            <div className="ai-chat-suggestions">
                                {suggestions.map((suggestion, index) => (
                                    <button
                                        key={index}
                                        className="ai-chat-suggestion"
                                        onClick={() => handleSendMessage(suggestion)}
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {messages.map(message => (
                    <div
                        key={message.id}
                        className={`ai-chat-message ${message.role === 'user' ? 'user' : 'assistant'}`}
                    >
                        <div className="ai-chat-message-content">
                            {message.content.split('\n').map((line, i) => (
                                <React.Fragment key={i}>
                                    {line}
                                    {i < message.content.split('\n').length - 1 && <br />}
                                </React.Fragment>
                            ))}
                        </div>

                        {message.relatedReports && message.relatedReports.length > 0 && (
                            <div className="ai-chat-related-reports">
                                <span className="ai-chat-related-title">📊 Relatórios relacionados:</span>
                                {message.relatedReports.map(report => (
                                    <a
                                        key={report.id}
                                        href={`/reports/${report.id}`}
                                        className="ai-chat-report-link"
                                    >
                                        {report.name}
                                        <span className="ai-chat-report-badge">
                                            {report.type}
                                        </span>
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>
                ))}

                {isLoading && (
                    <div className="ai-chat-message assistant">
                        <div className="ai-chat-typing">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            <div className="ai-chat-input-container">
                <input
                    type="text"
                    className="ai-chat-input"
                    placeholder="Digite sua pergunta..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={isLoading}
                />
                <button
                    className="ai-chat-send"
                    onClick={() => handleSendMessage()}
                    disabled={!input.trim() || isLoading}
                >
                    ➤
                </button>
            </div>
        </div>
    );
};

export default AIChatWindow;
