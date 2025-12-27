import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { applicationService } from '../services/applicationService';
import { publishService } from '../services/publishService';
import { clientService } from '../services/clientService';
import Pagination from '../components/Pagination';
import SortableHeader from '../components/SortableHeader';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import type { Application, Client } from '../types';
import { useAuth } from '../contexts/AuthContext';

const Applications: React.FC = () => {
    const { user } = useAuth();
    const [applications, setApplications] = useState<Application[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [downloading, setDownloading] = useState(false);

    const [viewDescriptionApp, setViewDescriptionApp] = useState<Application | null>(null);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Sorting state
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    // Publish Modal State
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [clients, setClients] = useState<Client[]>([]);
    const [publishSelectedClientIds, setPublishSelectedClientIds] = useState<number[]>([]);
    const [publishAllClients, setPublishAllClients] = useState(false);
    const [publishDescription, setPublishDescription] = useState('Atualização');
    const [publishing, setPublishing] = useState(false);
    const [publishResult, setPublishResult] = useState<{ success: boolean; message: string } | null>(null);

    useEffect(() => {
        applicationService.getAll()
            .then(setApplications)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    // Load clients for publish modal
    useEffect(() => {
        const loadClients = async () => {
            try {
                const clientsData = await clientService.getAll();
                setClients(clientsData);
            } catch (err) {
                console.error('Failed to load clients:', err);
            }
        };
        loadClients();
    }, []);

    const filteredApplications = applications.filter(app => {
        const matchesSearch = app.name.toLowerCase().includes(search.toLowerCase()) ||
            app.description?.toLowerCase().includes(search.toLowerCase());
        return matchesSearch;
    });

    // Sorted data
    const sortedApplications = useMemo(() => {
        if (!sortColumn) return filteredApplications;

        return [...filteredApplications].sort((a, b) => {
            let aVal: any, bVal: any;
            switch (sortColumn) {
                case 'name': aVal = a.name.toLowerCase(); bVal = b.name.toLowerCase(); break;
                case 'supportVisible': aVal = a.supportVisible ? 1 : 0; bVal = b.supportVisible ? 1 : 0; break;
                case 'version': aVal = a.latestVersion || ''; bVal = b.latestVersion || ''; break;
                case 'createdAt': aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); break;
                default: return 0;
            }
            if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredApplications, sortColumn, sortDirection]);

    // Reset to page 1 when filters or sorting change
    useEffect(() => {
        setCurrentPage(1);
    }, [search, sortColumn, sortDirection]);

    // Paginated data
    const paginatedApplications = sortedApplications.slice(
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
        const currentPageIds = paginatedApplications.map(a => a.id);
        const allSelected = currentPageIds.every(id => selectedIds.includes(id));
        if (allSelected) {
            setSelectedIds(prev => prev.filter(id => !currentPageIds.includes(id)));
        } else {
            setSelectedIds(prev => [...new Set([...prev, ...currentPageIds])]);
        }
    };

    const handleDownload = async () => {
        if (selectedIds.length === 0) return;

        setDownloading(true);
        try {
            const blob = await applicationService.download(selectedIds);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `applications_${Date.now()}.zip`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('Falha ao baixar aplicações');
        } finally {
            setDownloading(false);
        }
    };

    // Handle Publish Click - Check validation status before opening modal
    const handlePublishClick = () => {
        if (selectedIds.length === 0) {
            alert('Selecione ao menos uma aplicação para publicar.');
            return;
        }

        // Check if any selected application has pending version
        const selectedApps = applications.filter(a => selectedIds.includes(a.id));
        const pendingApps = selectedApps.filter(a => a.latestVersionStatus === 'pending');

        if (pendingApps.length > 0) {
            const pendingNames = pendingApps.map(a => a.name).join(', ');
            alert(`Não é possível publicar as seguintes aplicações com versão pendente:\n\n${pendingNames}\n\nAprove as versões antes de publicar.`);
            return;
        }

        setShowPublishModal(true);
    };

    const handlePublish = async () => {
        if (selectedIds.length === 0 || publishing) return;

        if (!publishAllClients && publishSelectedClientIds.length === 0) {
            alert('Selecione pelo menos um cliente ou marque "Todos".');
            return;
        }

        setPublishing(true);
        try {
            let clientKeysArray: string[];

            if (publishAllClients) {
                clientKeysArray = ['todos'];
            } else {
                clientKeysArray = clients
                    .filter(c => publishSelectedClientIds.includes(c.id))
                    .map(c => c.clientKey);
            }

            const result = await publishService.publish({
                applicationIds: selectedIds,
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

    const handleClosePublishModal = () => {
        setShowPublishModal(false);
        setPublishSelectedClientIds([]);
        setPublishAllClients(false);
        setPublishDescription('Atualização');
        setPublishResult(null);
    };

    const handleToggleAllClients = () => {
        if (!publishAllClients) {
            setPublishSelectedClientIds([]);
        }
        setPublishAllClients(!publishAllClients);
    };

    const renderDescription = (app: Application) => {
        const maxLength = 60;
        if (!app.description) return null;

        if (app.description.length <= maxLength) {
            return (
                <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                    {app.description}
                </span>
            );
        }

        return (
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                {app.description.substring(0, maxLength)}...
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setViewDescriptionApp(app);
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
                    <h1 className="page-title">Aplicações</h1>
                    <p className="page-description">Gerencie as aplicações do sistema</p>
                </div>
                {(user?.role === 'developer' || user?.role === 'admin') && (
                    <Link to="/applications/upload" className="btn btn-primary">
                        <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Nova Aplicação
                    </Link>
                )}
            </div>

            {/* Filters Toolbar */}
            <div className="card" style={{ marginBottom: '2rem', padding: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                    {/* Top Row: Search */}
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                                    {selectedIds.length} selecionado(s)
                                </span>
                                <button
                                    className="btn btn-secondary"
                                    onClick={handleDownload}
                                    disabled={downloading}
                                    title="Baixar arquivos"
                                >
                                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    {downloading ? 'Baixando...' : 'Download'}
                                </button>
                                {(user?.role === 'developer' || user?.role === 'admin') && (
                                    <button
                                        className="btn btn-primary"
                                        onClick={handlePublishClick}
                                        disabled={publishing}
                                        title="Publicar aplicações"
                                    >
                                        📤 {publishing ? 'Publicando...' : 'Publicar'}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Applications Table Card */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container" style={{ overflowX: 'auto' }}>
                    <table className="table">
                        <thead>
                            <tr>
                                <th style={{ width: '40px', textAlign: 'center' }}>
                                    <input
                                        type="checkbox"
                                        checked={paginatedApplications.length > 0 && paginatedApplications.every(a => selectedIds.includes(a.id))}
                                        onChange={toggleSelectAll}
                                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                    />
                                </th>
                                <SortableHeader column="name" label="Aplicação" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '45%' }} />
                                <SortableHeader column="supportVisible" label="Suporte" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '12%' }} />
                                <SortableHeader column="version" label="Versão" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '12%' }} />
                                <SortableHeader column="createdAt" label="Data" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} style={{ width: '15%' }} />
                                <th style={{ width: '16%', textAlign: 'right', paddingRight: '1.5rem' }}>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedApplications.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                            <svg width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ opacity: 0.2 }}>
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                            </svg>
                                            <span>Nenhuma aplicação encontrada</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedApplications.map((app) => (
                                    <tr key={app.id}>
                                        <td style={{ textAlign: 'center' }}>
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(app.id)}
                                                onChange={() => toggleSelect(app.id)}
                                                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                            />
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                                <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{app.name}</span>
                                                {renderDescription(app)}
                                            </div>
                                        </td>
                                        <td>
                                            <span
                                                className="badge"
                                                style={{
                                                    background: app.supportVisible ? '#dcfce7' : '#fee2e2',
                                                    color: app.supportVisible ? '#166534' : '#991b1b',
                                                }}
                                                title={app.supportVisible ? 'Visível para usuários de suporte' : 'Oculto para usuários de suporte'}
                                            >
                                                {app.supportVisible ? 'Visível' : '🚫 Oculto'}
                                            </span>
                                        </td>
                                        <td>
                                            <span style={{
                                                background: 'var(--color-bg-tertiary)',
                                                padding: '0.2rem 0.5rem',
                                                borderRadius: 'var(--radius-sm)',
                                                fontSize: '0.85rem',
                                                fontFamily: 'var(--font-mono)',
                                                color: 'var(--color-text-secondary)'
                                            }}>
                                                {app.latestVersion || 'v1.0'}
                                            </span>
                                        </td>
                                        <td style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                                            {new Date(app.createdAt).toLocaleDateString('pt-BR')}
                                        </td>
                                        <td style={{ textAlign: 'right', paddingRight: '1.5rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                                <Link
                                                    to={`/applications/${app.id}`}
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
                                                        to={`/applications/upload?applicationId=${app.id}`}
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
                    totalItems={sortedApplications.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                />
            </div>

            {/* Description Modal */}
            {viewDescriptionApp && (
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
                    onClick={() => setViewDescriptionApp(null)}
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
                        <h3 style={{ marginTop: 0, paddingRight: '2rem' }}>{viewDescriptionApp.name}</h3>
                        <button
                            onClick={() => setViewDescriptionApp(null)}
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
                            {viewDescriptionApp.description}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                            <button
                                className="btn btn-secondary"
                                onClick={() => setViewDescriptionApp(null)}
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Publish Modal */}
            {showPublishModal && (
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
                    onClick={handleClosePublishModal}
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
                            📤 Publicar {selectedIds.length} Aplicação(ões)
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
                                        onClick={handleClosePublishModal}
                                    >
                                        Fechar
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">
                                        Publicar para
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
                                        <MultiSelectDropdown
                                            options={clients.map(c => ({ id: c.id, label: `${c.name} (${c.clientKey})` }))}
                                            selectedIds={publishSelectedClientIds}
                                            onChange={setPublishSelectedClientIds}
                                            placeholder="Selecione os clientes..."
                                        />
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
                                        onClick={handleClosePublishModal}
                                        disabled={publishing}
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        className="btn btn-primary"
                                        onClick={handlePublish}
                                        disabled={publishing || (!publishAllClients && publishSelectedClientIds.length === 0)}
                                    >
                                        {publishing ? 'Publicando...' : '📤 Publicar'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Applications;
