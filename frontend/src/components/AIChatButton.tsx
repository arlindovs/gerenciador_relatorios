import React, { useState } from 'react';
import AIChatWindow from './AIChatWindow';

const AIChatButton: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <button
                className={`ai-chat-button ${isOpen ? 'active' : ''}`}
                onClick={() => setIsOpen(!isOpen)}
                title="Assistente de IA"
            >
                <span className="ai-chat-button-icon">
                    {isOpen ? '✕' : '🤖'}
                </span>
            </button>

            <AIChatWindow isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </>
    );
};

export default AIChatButton;
