import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import Pagination from '../components/Pagination';
import SortableHeader from '../components/SortableHeader';
import type { AuditLog } from '../types';

const Audit: React.FC = () => {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState({
        action: '',
        entityType: '',
    });


    const [search, setSearch] = useState('');

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Sorting state
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    // Filtered Logs
    const filteredLogs = logs.filter(log =>
        log.action.toLowerCase().includes(search.toLowerCase()) ||
        log.entityType.toLowerCase().includes(search.toLowerCase()) ||
        (log.userName && log.userName.toLowerCase().includes(search.toLowerCase())) ||
        (log.details && JSON.stringify(log.details).toLowerCase().includes(search.toLowerCase()))
    );

    // Sorted Logs
    const sortedLogs = useMemo(() => {
        if (!sortColumn) return filteredLogs;

        return [...filteredLogs].sort((a, b) => {
            let aVal: any, bVal: any;
            switch (sortColumn) {
                case 'createdAt': aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); break;
                case 'userName': aVal = a.userName?.toLowerCase() || ''; bVal = b.userName?.toLowerCase() || ''; break;
                case 'action': aVal = a.action.toLowerCase(); bVal = b.action.toLowerCase(); break;
                case 'entityType': aVal = a.entityType.toLowerCase(); bVal = b.entityType.toLowerCase(); break;
                case 'details': aVal = a.details ? JSON.stringify(a.details) : ''; bVal = b.details ? JSON.stringify(b.details) : ''; break;
                default: return 0;
            }
            if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredLogs, sortColumn, sortDirection]);

    // Paginated Logs
    const paginatedLogs = sortedLogs.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize
    );

    const handleSort = (column: string) => {
        if (sortColumn === column) {
            setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortColumn(column);
            setSortDirection('asc');
        }
    };

    // Reset page on search or sort
    useEffect(() => {
        setCurrentPage(1);
    }, [search, sortColumn, sortDirection]);

    useEffect(() => {
        loadLogs();
    }, []);

    const loadLogs = async () => {
        try {
            const params = new URLSearchParams();
            if (filter.action) params.append('action', filter.action);
            if (filter.entityType) params.append('entityType', filter.entityType);
            params.append('limit', '500');

            const response = await api.get(`/audit/logs?${params.toString()}`);
            setLogs(response.data.data);
        } catch (err) {
            console.error('Failed to load audit logs:', err);
        } finally {
            setLoading(false);
        }
    };

    const getActionColor = (action: string): string => {
        if (action.includes('CREATE') || action.includes('UPLOAD')) return 'badge-success';
        if (action.includes('DELETE') || action.includes('DEACTIVATE')) return 'badge-error';
        if (action.includes('DEPLOY') || action.includes('ROLLBACK')) return 'badge-info';
        return 'badge-primary';
    };

    const formatDetails = (details: Record<string, unknown> | null): string => {
        if (!details) return '-';
        const entries = Object.entries(details)
            .filter(([key]) => !['method', 'path', 'body'].includes(key))
            .map(([key, value]) => `${key}: ${value}`)
            .slice(0, 3);
        return entries.join(', ') || '-';
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
                <span className="loader"></span>
            </div>
        );
    }

    return (
        <div>
            <div className="page-header" style={{ marginBottom: '0.1rem' }}>
                <div>
                    <h1 className="page-title">Auditoria</h1>
                    <p className="page-description">Histórico de todas as ações do sistema</p>
                </div>
            </div>

            {/* Filters and Search */}
            <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    <div style={{ position: 'relative', width: '100%', maxWidth: '400px' }}>
                        <svg
                            width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Buscar por ação, entidade ou usuário..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{ paddingLeft: '2.5rem' }}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                        <select
                            className="form-select"
                            value={filter.entityType}
                            onChange={(e) => setFilter({ ...filter, entityType: e.target.value })}
                            style={{ maxWidth: '200px' }}
                        >
                            <option value="">Todos os tipos</option>
                            <option value="report">Relatórios</option>
                            <option value="report_version">Versões</option>
                            <option value="client">Clientes</option>
                            <option value="deployment">Deploys</option>
                            <option value="global_deployment">Deploy Global</option>
                        </select>
                        <button className="btn btn-primary" onClick={loadLogs}>
                            Filtrar
                        </button>
                    </div>
                </div>
            </div>

            {/* Logs Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container" style={{ overflowX: 'auto' }}>
                    <table className="table">
                        <thead>
                            <tr>
                                <SortableHeader column="createdAt" label="Data/Hora" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="userName" label="Usuário" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="action" label="Ação" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="entityType" label="Tipo" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="details" label="Detalhes" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedLogs.map((log) => (
                                <tr key={log.id}>
                                    <td style={{ whiteSpace: 'nowrap' }}>
                                        {new Date(log.createdAt).toLocaleString('pt-BR')}
                                    </td>
                                    <td>{log.userName || 'Sistema'}</td>
                                    <td>
                                        <span className={`badge ${getActionColor(log.action)}`}>
                                            {log.action}
                                        </span>
                                    </td>
                                    <td>{log.entityType}</td>
                                    <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {formatDetails(log.details)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {logs.length > 0 && (
                    <Pagination
                        currentPage={currentPage}
                        totalItems={sortedLogs.length}
                        pageSize={pageSize}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={setPageSize}
                    />
                )}
            </div>
        </div>
    );
};

export default Audit;
