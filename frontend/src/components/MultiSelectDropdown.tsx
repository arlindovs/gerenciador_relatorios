import React, { useState, useRef, useEffect } from 'react';

interface Option {
    id: number;
    label: string;
}

interface MultiSelectDropdownProps {
    options: Option[];
    selectedIds: number[];
    onChange: (selectedIds: number[]) => void;
    placeholder?: string;
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
    options,
    selectedIds,
    onChange,
    placeholder = 'Selecione...',
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setSearchTerm('');
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Focus search input when dropdown opens
    useEffect(() => {
        if (isOpen && searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [isOpen]);

    const toggleOption = (id: number) => {
        if (selectedIds.includes(id)) {
            onChange(selectedIds.filter(i => i !== id));
        } else {
            onChange([...selectedIds, id]);
        }
    };

    // Filter options based on search term
    const filteredOptions = options.filter(option =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const selectAll = () => {
        // Select all filtered options
        const filteredIds = filteredOptions.map(o => o.id);
        const newSelectedIds = [...new Set([...selectedIds, ...filteredIds])];
        onChange(newSelectedIds);
    };

    const clearAll = () => {
        onChange([]);
        setSearchTerm('');
    };

    const selectedLabels = options
        .filter(o => selectedIds.includes(o.id))
        .map(o => o.label);

    return (
        <div ref={dropdownRef} style={{ position: 'relative' }}>
            <div
                className="form-input"
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: '38px',
                }}
            >
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    {selectedLabels.length === 0 ? (
                        <span style={{ color: 'var(--color-text-muted)' }}>{placeholder}</span>
                    ) : selectedLabels.length <= 2 ? (
                        selectedLabels.join(', ')
                    ) : (
                        `${selectedLabels.length} selecionados`
                    )}
                </div>
                <span style={{ marginLeft: '0.5rem', color: 'var(--color-text-muted)' }}>
                    {isOpen ? '▲' : '▼'}
                </span>
            </div>

            {isOpen && (
                <div
                    style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        background: 'var(--color-bg-card)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        marginTop: '4px',
                        zIndex: 100,
                        maxHeight: '300px',
                        overflowY: 'auto',
                        boxShadow: 'var(--shadow-lg)',
                    }}
                >
                    {/* Search Input */}
                    <div
                        style={{
                            padding: '0.5rem',
                            borderBottom: '1px solid var(--color-border)',
                            background: 'var(--color-bg-tertiary)',
                            position: 'sticky',
                            top: 0,
                            zIndex: 1,
                        }}
                    >
                        <div style={{ position: 'relative' }}>
                            <svg
                                width="16"
                                height="16"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                style={{
                                    position: 'absolute',
                                    left: '10px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: 'var(--color-text-muted)',
                                    pointerEvents: 'none',
                                }}
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                ref={searchInputRef}
                                type="text"
                                placeholder="Pesquisar..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                    width: '100%',
                                    padding: '0.4rem 0.5rem 0.4rem 2rem',
                                    border: '1px solid var(--color-border)',
                                    borderRadius: 'var(--radius-sm)',
                                    fontSize: '0.85rem',
                                    background: 'var(--color-bg-card)',
                                    color: 'var(--color-text-primary)',
                                    outline: 'none',
                                }}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = 'var(--color-accent-primary)';
                                    e.currentTarget.style.boxShadow = '0 0 0 2px rgba(79, 70, 229, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = 'var(--color-border)';
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            />
                        </div>
                    </div>

                    {/* Actions */}
                    <div
                        style={{
                            display: 'flex',
                            gap: '0.5rem',
                            padding: '0.5rem',
                            borderBottom: '1px solid var(--color-border)',
                            background: 'var(--color-bg-tertiary)',
                        }}
                    >
                        <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', flex: 1, background: 'var(--color-bg-card)' }}
                            onClick={(e) => { e.stopPropagation(); selectAll(); }}
                        >
                            {searchTerm ? 'Selecionar Filtrados' : 'Selecionar Todos'}
                        </button>
                        <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', flex: 1, background: 'var(--color-bg-card)' }}
                            onClick={(e) => { e.stopPropagation(); clearAll(); }}
                        >
                            Limpar
                        </button>
                    </div>

                    {/* Options */}
                    {filteredOptions.map(option => (
                        <div
                            key={option.id}
                            onClick={() => toggleOption(option.id)}
                            style={{
                                padding: '0.5rem 0.75rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                background: selectedIds.includes(option.id)
                                    ? '#e0e7ff' // Indigo 100
                                    : 'transparent',
                                color: selectedIds.includes(option.id)
                                    ? 'var(--color-accent-primary)'
                                    : 'var(--color-text-primary)',
                            }}
                            onMouseEnter={(e) => {
                                if (!selectedIds.includes(option.id)) {
                                    e.currentTarget.style.background = 'var(--color-bg-tertiary)';
                                }
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = selectedIds.includes(option.id)
                                    ? '#e0e7ff'
                                    : 'transparent';
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={selectedIds.includes(option.id)}
                                onChange={() => { }}
                                style={{ pointerEvents: 'none', accentColor: 'var(--color-accent-primary)' }}
                            />
                            <span>{option.label}</span>
                        </div>
                    ))}

                    {filteredOptions.length === 0 && (
                        <div style={{ padding: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
                            {searchTerm ? `Nenhum resultado para "${searchTerm}"` : 'Nenhuma opção disponível'}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default MultiSelectDropdown;
