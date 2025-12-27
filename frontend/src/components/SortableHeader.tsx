import React from 'react';

interface SortableHeaderProps {
    column: string;
    label: string;
    sortColumn: string | null;
    sortDirection: 'asc' | 'desc';
    onSort: (column: string) => void;
    style?: React.CSSProperties;
}

const SortableHeader: React.FC<SortableHeaderProps> = ({
    column,
    label,
    sortColumn,
    sortDirection,
    onSort,
    style
}) => {
    const isActive = sortColumn === column;

    return (
        <th
            className="sortable-header"
            onClick={() => onSort(column)}
            style={{ cursor: 'pointer', userSelect: 'none', ...style }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>{label}</span>
                <span className={`sort-indicator ${isActive ? 'active' : ''}`}>
                    {isActive ? (sortDirection === 'asc' ? '▲' : '▼') : '▽'}
                </span>
            </div>
        </th>
    );
};

export default SortableHeader;
