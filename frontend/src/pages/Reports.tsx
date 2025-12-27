import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { reportService } from '../services/reportService';
import { clientService } from '../services/clientService';
import { publishService } from '../services/publishService';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import Pagination from '../components/Pagination';
import SortableHeader from '../components/SortableHeader';
import type { Report, Client } from '../types';
import { useAuth } from '../contexts/AuthContext';

const Reports: React.FC = () => {
    const { user } = useAuth();
    const [reports, setReports] = useState<Report[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'global' | 'exclusive'>('all');
    const [search, setSearch] = useState('');
    const [selectedClientIds, setSelectedClientIds] = useState<number[]>([]);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [downloading, setDownloading] = useState(false);

    const [viewDescriptionReport, setViewDescriptionReport] = useState<Report | null>(null);

    // Publish Modal State
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [publishSelectedClientIds, setPublishSelectedClientIds] = useState<number[]>([]);
    const [publishAllClients, setPublishAllClients] = useState(false);
    const [publishDescription, setPublishDescription] = useState('Atualização');
    const [publishing, setPublishing] = useState(false);
    const [publishResult, setPublishResult] = useState<{ success: boolean; message: string } | null>(null);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Sorting state
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    useEffect(() => {
        Promise.all([
            reportService.getAll(),
            clientService.getAll(),
        ])
            .then(([reportsData, clientsData]) => {
                setReports(reportsData);
                setClients(clientsData);
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const filteredReports = reports.filter(report => {
        const matchesFilter = filter === 'all' || report.type === filter;
        const matchesSearch = report.name.toLowerCase().includes(search.toLowerCase()) ||
            report.description?.toLowerCase().includes(search.toLowerCase());

        // Filter by selected clients (only when exclusive filter is active)
        let matchesClient = true;
        if (filter === 'exclusive' && selectedClientIds.length > 0) {
            matchesClient = report.assignedClients?.some(clientId =>
                selectedClientIds.includes(clientId)
            ) ?? false;
        }

        return matchesFilter && matchesSearch && matchesClient;
    });

    // Sorted data
    const sortedReports = useMemo(() => {
        if (!sortColumn) return filteredReports;

        return [...filteredReports].sort((a, b) => {
            let aVal: any, bVal: any;
            switch (sortColumn) {
                case 'name': aVal = a.name.toLowerCase(); bVal = b.name.toLowerCase(); break;
                case 'type': aVal = a.type; bVal = b.type; break;
                case 'supportVisible': aVal = a.supportVisible ? 1 : 0; bVal = b.supportVisible ? 1 : 0; break;
                case 'clients': aVal = a.assignedClientNames?.length || 0; bVal = b.assignedClientNames?.length || 0; break;
                case 'version': aVal = a.latestVersion || ''; bVal = b.latestVersion || ''; break;
                case 'createdAt': aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); break;
                default: return 0;
            }
            if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredReports, sortColumn, sortDirection]);

    // Reset to page 1 when filters or sorting change
    useEffect(() => {
        setCurrentPage(1);
    }, [filter, search, selectedClientIds, sortColumn, sortDirection]);

    // Paginated data
    const paginatedReports = sortedReports.slice(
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

    const toggleSelect = (id: number) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const toggleSelectAll = () => {
        const currentPageIds = paginatedReports.map(r => r.id);
        const allSelected = currentPageIds.every(id => selectedIds.includes(id));
        if (allSelected) {
            setSelectedIds(prev => prev.filter(id => !currentPageIds.includes(id)));
        } else {
            setSelectedIds(prev => [...new Set([...prev, ...currentPageIds])]);
        }
    };

    const handleDownload = async (type: 'functional' | 'source') => {
        if (selectedIds.length === 0) return;

        setDownloading(true);
        try {
            const blob = await reportService.download(selectedIds, type);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `reports_${type}_${Date.now()}.zip`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('Falha ao baixar relatórios');
        } finally {
            setDownloading(false);
        }
    };

    // Handle Publish Click - Check validation status before opening modal
    const handlePublishClick = () => {
        if (selectedIds.length === 0) return;

        // Find reports with pending validation status
        const pendingReports = reports.filter(
            r => selectedIds.includes(r.id) && r.latestVersionStatus === 'pending'
        );

        if (pendingReports.length > 0) {
            const reportNames = pendingReports.map(r => `• ${r.name} (v${r.latestVersion})`).join('\n');
            alert(
                `Não é possível publicar. Os seguintes relatórios estão pendentes de validação:\n\n${reportNames}\n\nAprove as versões antes de publicar.`
            );
            return;
        }

        setShowPublishModal(true);
    };

    const renderDescription = (report: Report) => {
        const maxLength = 60;
        if (!report.description) return null;

        if (report.description.length <= maxLength) {
            return (
                <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                    {report.description}
                </span>
            );
        }

        return (
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                {report.description.substring(0, maxLength)}...
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setViewDescriptionReport(report);
                    }}
                    style={{
                        border: 'none',
                        background: 'none',
                        color: 'var(--color-accent-primary)',
                        cursor: 'pointer',
                        padding: '0 4px',
                        fontSize: '0.8rem',
                        textDecoration: 'underline'
                    }}
                >
                    Ver mais
                </button>
            </span>
        );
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
                    <h1 className="page-title">Relatórios</h1>
                    <p className="page-description">Gerencie e emita seus relatórios do sistema</p>
                </div>
                {(user?.role === 'developer' || user?.role === 'admin') && (
                    <Link to="/upload" className="btn btn-primary">
                        <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Novo Relatório
                    </Link>
                )}
            </div>

            {/* Filters Toolbar */}
            <div className="card" style={{ marginBottom: '2rem', padding: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                    {/* Top Row: Search, Client Filter (centered), and Tabs */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>

                        {/* Search Input */}
                        <div style={{ position: 'relative', width: '100%', maxWidth: '320px' }}>
                            <svg
                                width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="Buscar por nome ou descrição..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                style={{ paddingLeft: '2.5rem' }}
                            />
                        </div>

                        {/* Client Filter - Centered (shown only when Exclusivos is selected) */}
                        {filter === 'exclusive' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, justifyContent: 'center', maxWidth: '400px' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                                    Filtrar Cliente:
                                </span>
                                <div style={{ flex: 1, minWidth: '200px' }}>
                                    <MultiSelectDropdown
                                        options={clients.map(c => ({ id: c.id, label: c.name }))}
                                        selectedIds={selectedClientIds}
                                        onChange={setSelectedClientIds}
                                        placeholder="Selecione os clientes..."
                                    />
                                </div>
                            </div>
                        )}

                        {/* Filter Tabs */}
                        <div style={{ display: 'flex', background: 'var(--color-bg-tertiary)', padding: '4px', borderRadius: 'var(--radius-md)' }}>
                            <button
                                className={`btn ${filter === 'all' ? 'btn-white shadow-sm' : 'btn-ghost'}`}
                                onClick={() => { setFilter('all'); setSelectedClientIds([]); }}
                                style={{
                                    background: filter === 'all' ? 'white' : 'transparent',
                                    color: filter === 'all' ? 'var(--color-accent-primary)' : 'var(--color-text-secondary)',
                                    boxShadow: filter === 'all' ? 'var(--shadow-sm)' : 'none',
                                    fontWeight: filter === 'all' ? 600 : 500,
                                    padding: '0.4rem 1rem',
                                    borderRadius: 'var(--radius-sm)'
                                }}
                            >
                                Todos
                            </button>
                            <button
                                className={`btn`}
                                onClick={() => { setFilter('global'); setSelectedClientIds([]); }}
                                style={{
                                    background: filter === 'global' ? 'white' : 'transparent',
                                    color: filter === 'global' ? 'var(--color-accent-primary)' : 'var(--color-text-secondary)',
                                    boxShadow: filter === 'global' ? 'var(--shadow-sm)' : 'none',
                                    fontWeight: filter === 'global' ? 600 : 500,
                                    padding: '0.4rem 1rem',
                                    borderRadius: 'var(--radius-sm)'
                                }}
                            >
                                Globais
                            </button>
                            <button
                                className={`btn`}
                                onClick={() => setFilter('exclusive')}
                                style={{
                                    background: filter === 'exclusive' ? 'white' : 'transparent',
                                    color: filter === 'exclusive' ? 'var(--color-accent-primary)' : 'var(--color-text-secondary)',
                                    boxShadow: filter === 'exclusive' ? 'var(--shadow-sm)' : 'none',
                                    fontWeight: filter === 'exclusive' ? 600 : 500,
                                    padding: '0.4rem 1rem',
                                    borderRadius: 'var(--radius-sm)'
                                }}
                            >
                                Exclusivos
                            </button>
                        </div>
                    </div>

                    {/* Bottom Row: Bulk Actions (shown only when items are selected) */}
                    {selectedIds.length > 0 && (
                        <div style={{
                            display: 'flex',
                            gap: '1rem',
                            alignItems: 'center',
                            paddingTop: '1.25rem',
                            borderTop: '1px solid var(--color-border)',
                            animation: 'fadeIn 0.2s ease',
                            justifyContent: 'flex-end'
                        }}>
                            {/* Bulk Actions */}
                            {selectedIds.length > 0 && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                                        {selectedIds.length} selecionado(s)
                                    </span>
                                    <button
                                        className="btn btn-secondary"
                                        onClick={() => handleDownload('functional')}
                                        disabled={downloading}
                                        title="Baixar arquivos compilados (.jasper)"
                                    >
                                        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                        </svg>
                                        Funcional (.jasper)
                                    </button>
                                    {(user?.role === 'developer' || user?.role === 'admin') && (
                                        <button
                                            className="btn btn-secondary"
                                            onClick={() => handleDownload('source')}
                                            disabled={downloading}
                                            title="Baixar arquivos fonte (.jrxml)"
                                        >
                                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                                            </svg>
                                            Código Fonte
                                        </button>
                                    )}
                                    {(user?.role === 'developer' || user?.role === 'admin') && (
                                        <button
                                            className="btn btn-primary"
                                            onClick={handlePublishClick}
                                            title="Publicar relatórios selecionados"
                                        >
                                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                            </svg>
                                            Publicar
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Reports Table Card */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container" style={{ overflowX: 'auto' }}>
                    <table className="table">
                        <thead>
                            <tr>
                                <th style={{ width: '40px', textAlign: 'center' }}>
                                    <input
                                        type="checkbox"
                                        checked={paginatedReports.length > 0 && paginatedReports.every(r => selectedIds.includes(r.id))}
                                        onChange={toggleSelectAll}
                                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                    />
                                </th>
                                <SortableHeader column="name" label="Relatório" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '38%' }} />
                                <SortableHeader column="type" label="Tipo" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '8%' }} />
                                <SortableHeader column="supportVisible" label="Suporte" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '8%' }} />
                                {filter !== 'global' && <SortableHeader column="clients" label="Clientes Atribuídos" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '14%' }} />}
                                <SortableHeader column="version" label="Versão" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '8%' }} />
                                <SortableHeader column="createdAt" label="Data" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '10%' }} />
                                <th style={{ width: '10%', textAlign: 'right', paddingRight: '1.5rem' }}>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedReports.length === 0 ? (
                                <tr>
                                    <td colSpan={filter !== 'global' ? 8 : 7} style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                            <svg width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ opacity: 0.2 }}>
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            <span>Nenhum relatório encontrado</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedReports.map((report) => (
                                    <tr key={report.id}>
                                        <td style={{ textAlign: 'center' }}>
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(report.id)}
                                                onChange={() => toggleSelect(report.id)}
                                                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                            />
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                                <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{report.name}</span>
                                                {renderDescription(report)}
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`badge ${report.type === 'global' ? 'badge-primary' : 'badge-warning'}`}>
                                                {report.type === 'global' ? 'Global' : 'Exclusivo'}
                                            </span>
                                        </td>
                                        <td>
                                            <span
                                                className="badge"
                                                style={{
                                                    background: report.supportVisible ? '#dcfce7' : '#fee2e2',
                                                    color: report.supportVisible ? '#166534' : '#991b1b',
                                                }}
                                                title={report.supportVisible ? 'Visível para usuários de suporte' : 'Oculto para usuários de suporte'}
                                            >
                                                {report.supportVisible ? 'Visível' : '🚫 Oculto'}
                                            </span>
                                        </td>
                                        {filter !== 'global' && (
                                            <td>
                                                {report.type === 'exclusive' && report.assignedClientNames?.length ? (
                                                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                                        {report.assignedClientNames.slice(0, 3).map((name, idx) => (
                                                            <span key={idx} className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                                                                {name}
                                                            </span>
                                                        ))}
                                                        {report.assignedClientNames.length > 3 && (
                                                            <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                                                                +{report.assignedClientNames.length - 3}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>-</span>
                                                )}
                                            </td>
                                        )}
                                        <td>
                                            <span style={{
                                                background: 'var(--color-bg-tertiary)',
                                                padding: '0.2rem 0.5rem',
                                                borderRadius: 'var(--radius-sm)',
                                                fontSize: '0.85rem',
                                                fontFamily: 'var(--font-mono)',
                                                color: 'var(--color-text-secondary)'
                                            }}>
                                                {report.latestVersion || 'v1.0'}
                                            </span>
                                        </td>
                                        <td style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                                            {new Date(report.createdAt).toLocaleDateString('pt-BR')}
                                        </td>
                                        <td style={{ textAlign: 'right', paddingRight: '1.5rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                                <Link
                                                    to={`/reports/${report.id}`}
                                                    className="btn-icon"
                                                    title="Ver Detalhes"
                                                >
                                                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                </Link>
                                                {(user?.role === 'developer' || user?.role === 'admin') && (
                                                    <Link
                                                        to={`/upload?reportId=${report.id}`}
                                                        className="btn-icon"
                                                        title="Nova Versão"
                                                    >
                                                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                                        </svg>
                                                    </Link>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <Pagination
                    currentPage={currentPage}
                    totalItems={sortedReports.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                />
            </div>

            {/* Description Modal */}
            {viewDescriptionReport && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                    }}
                    onClick={() => setViewDescriptionReport(null)}
                >
                    <div
                        className="card"
                        style={{
                            width: '500px',
                            maxHeight: '80vh',
                            display: 'flex',
                            flexDirection: 'column',
                            position: 'relative'
                        }}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 style={{ marginTop: 0, paddingRight: '2rem' }}>{viewDescriptionReport.name}</h3>
                        <button
                            onClick={() => setViewDescriptionReport(null)}
                            style={{
                                position: 'absolute',
                                top: '1rem',
                                right: '1rem',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: 'var(--color-text-secondary)'
                            }}
                        >
                            <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        <div style={{
                            flex: 1,
                            overflowY: 'auto',
                            paddingRight: '0.5rem',
                            marginTop: '0.5rem',
                            whiteSpace: 'pre-wrap',
                            color: 'var(--color-text-secondary)',
                            lineHeight: '1.6'
                        }}>
                            {viewDescriptionReport.description}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                            <button
                                className="btn btn-secondary"
                                onClick={() => setViewDescriptionReport(null)}
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Publish Modal */}
            {showPublishModal && (() => {
                // Get selected reports
                const selectedReports = reports.filter(r => selectedIds.includes(r.id));

                // Check if all selected reports are exclusive (have assigned clients)
                const allExclusive = selectedReports.every(r => r.type === 'exclusive' && r.assignedClients && r.assignedClients.length > 0);
                const hasAnyGlobal = selectedReports.some(r => r.type === 'global');

                // Get unique client IDs from assigned clients (for exclusive reports)
                const assignedClientIds = [...new Set(selectedReports.flatMap(r => r.assignedClients || []))];

                // Initialize selected clients if modal just opened and it's exclusive only
                if (showPublishModal && publishSelectedClientIds.length === 0 && !publishAllClients && allExclusive && assignedClientIds.length > 0) {
                    setPublishSelectedClientIds(assignedClientIds);
                }

                // Determine if publish is allowed
                const canPublish = publishAllClients || publishSelectedClientIds.length > 0;

                const handlePublish = async () => {
                    if (!canPublish) {
                        alert('Selecione pelo menos um cliente ou marque a opção "Todos"');
                        return;
                    }

                    setPublishing(true);
                    setPublishResult(null);

                    try {
                        let clientKeysArray: string[];

                        if (publishAllClients) {
                            clientKeysArray = ['todos'];
                        } else {
                            // Get client keys from selected client IDs
                            clientKeysArray = clients
                                .filter(c => publishSelectedClientIds.includes(c.id))
                                .map(c => c.clientKey);
                        }

                        const result = await publishService.publish({
                            reportIds: selectedIds,
                            clientKeys: clientKeysArray,
                            description: publishDescription
                        });

                        setPublishResult({
                            success: true,
                            message: `Publicado com sucesso!\nArquivo: ${result.fileName}\n${result.filesPublished.length} arquivo(s) enviado(s)`
                        });
                    } catch (err) {
                        console.error('Publish failed:', err);
                        setPublishResult({
                            success: false,
                            message: err instanceof Error ? err.message : 'Erro ao publicar'
                        });
                    } finally {
                        setPublishing(false);
                    }
                };

                const handleCloseModal = () => {
                    setShowPublishModal(false);
                    setPublishSelectedClientIds([]);
                    setPublishAllClients(false);
                    setPublishDescription('Atualização');
                    setPublishResult(null);
                };

                const handleToggleAllClients = () => {
                    if (!publishAllClients) {
                        // When checking "Todos", clear individual selections
                        setPublishSelectedClientIds([]);
                    }
                    setPublishAllClients(!publishAllClients);
                };

                return (
                    <div
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: 'rgba(0,0,0,0.5)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 1000,
                        }}
                        onClick={handleCloseModal}
                    >
                        <div
                            className="card"
                            style={{
                                width: '500px',
                                maxHeight: '80vh',
                                overflow: 'auto'
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>
                                📤 Publicar Relatórios
                            </h3>

                            {publishResult ? (
                                <>
                                    <div style={{
                                        padding: '1rem',
                                        borderRadius: 'var(--radius-md)',
                                        background: publishResult.success ? '#dcfce7' : '#fee2e2',
                                        color: publishResult.success ? '#166534' : '#991b1b',
                                        marginBottom: '1rem',
                                        whiteSpace: 'pre-line'
                                    }}>
                                        {publishResult.success ? '✅ ' : '❌ '}{publishResult.message}
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                        <button
                                            className="btn btn-primary"
                                            onClick={handleCloseModal}
                                        >
                                            Fechar
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div style={{ marginBottom: '1rem' }}>
                                        <strong>Relatórios selecionados:</strong>
                                        <div style={{
                                            marginTop: '0.5rem',
                                            padding: '0.5rem',
                                            background: 'var(--color-bg-tertiary)',
                                            borderRadius: 'var(--radius-sm)',
                                            maxHeight: '100px',
                                            overflowY: 'auto'
                                        }}>
                                            {selectedReports.map(r => (
                                                <div key={r.id} style={{ fontSize: '0.875rem' }}>
                                                    • {r.name} {r.type === 'exclusive' ? '(Exclusivo)' : '(Global)'}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                                        <label className="form-label">
                                            Publicar para {hasAnyGlobal && <span style={{ color: 'var(--color-warning)' }}>(obrigatório para global)</span>}
                                        </label>

                                        {/* "Todos" checkbox */}
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.5rem',
                                            marginBottom: '0.75rem',
                                            padding: '0.75rem',
                                            background: publishAllClients ? 'var(--color-accent-primary-light, #e0f2fe)' : 'var(--color-bg-tertiary)',
                                            borderRadius: 'var(--radius-sm)',
                                            border: publishAllClients ? '2px solid var(--color-accent-primary)' : '2px solid transparent',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                        }}
                                            onClick={handleToggleAllClients}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={publishAllClients}
                                                onChange={handleToggleAllClients}
                                                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                                                onClick={e => e.stopPropagation()}
                                            />
                                            <span style={{ fontWeight: 600, color: publishAllClients ? 'var(--color-accent-primary)' : 'var(--color-text-primary)' }}>
                                                Todos os Clientes
                                            </span>
                                            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                                                (chave: "todos")
                                            </span>
                                        </div>

                                        {/* Client multi-select dropdown (hidden when "Todos" is checked) */}
                                        {!publishAllClients && (
                                            <>
                                                <MultiSelectDropdown
                                                    options={clients.map(c => ({ id: c.id, label: `${c.name} (${c.clientKey})` }))}
                                                    selectedIds={publishSelectedClientIds}
                                                    onChange={setPublishSelectedClientIds}
                                                    placeholder="Selecione os clientes..."
                                                />
                                                {allExclusive && assignedClientIds.length > 0 && publishSelectedClientIds.length > 0 && (
                                                    <small style={{ display: 'block', marginTop: '0.5rem', color: 'var(--color-accent-primary)' }}>
                                                        ✓ Clientes pré-selecionados dos relatórios exclusivos
                                                    </small>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                        <label className="form-label">Descrição</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={publishDescription}
                                            onChange={e => setPublishDescription(e.target.value)}
                                            placeholder="Descrição da atualização"
                                        />
                                    </div>

                                    <div style={{
                                        padding: '0.75rem',
                                        background: '#fef3c7',
                                        borderRadius: 'var(--radius-md)',
                                        marginBottom: '1rem',
                                        fontSize: '0.875rem',
                                        color: '#92400e'
                                    }}>
                                        ⚠️ <strong>Atenção:</strong> Esta ação irá publicar os arquivos no servidor de produção.
                                    </div>

                                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                        <button
                                            className="btn btn-secondary"
                                            onClick={handleCloseModal}
                                            disabled={publishing}
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            className="btn btn-primary"
                                            onClick={handlePublish}
                                            disabled={publishing || !canPublish}
                                        >
                                            {publishing ? 'Publicando...' : '📤 Publicar'}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

export default Reports;
