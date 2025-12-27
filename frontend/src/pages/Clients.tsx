import React, { useEffect, useState, useMemo } from 'react';
import { clientService } from '../services/clientService';
import Pagination from '../components/Pagination';
import SortableHeader from '../components/SortableHeader';
import type { Client } from '../types';
import { useAuth } from '../contexts/AuthContext';

const PLATFORM_TYPES = [
    'Commerce',
    'Clinic',
    'Web',
];

const Clients: React.FC = () => {
    const { user } = useAuth();
    const canEditClients = user?.role === 'developer' || user?.role === 'admin';
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingClient, setEditingClient] = useState<Client | null>(null);

    // Edit form state
    const [editClientName, setEditClientName] = useState('');
    const [editPlatformType, setEditPlatformType] = useState('');
    const [editActiveVersion, setEditActiveVersion] = useState('');
    const [editObservations, setEditObservations] = useState('');

    // Create form state
    const [newClientName, setNewClientName] = useState('');
    const [newClientKey, setNewClientKey] = useState('');
    const [newPlatformType, setNewPlatformType] = useState('');
    const [newActiveVersion, setNewActiveVersion] = useState('');
    const [newObservations, setNewObservations] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Sorting state
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    // Filtered data
    const filteredClients = clients.filter(client =>
        client.name.toLowerCase().includes(search.toLowerCase()) ||
        client.clientKey?.toLowerCase().includes(search.toLowerCase()) ||
        client.platformType?.toLowerCase().includes(search.toLowerCase())
    );

    // Sorted data
    const sortedClients = useMemo(() => {
        if (!sortColumn) return filteredClients;

        return [...filteredClients].sort((a, b) => {
            let aVal: any, bVal: any;
            switch (sortColumn) {
                case 'name': aVal = a.name.toLowerCase(); bVal = b.name.toLowerCase(); break;
                case 'clientKey': aVal = a.clientKey?.toLowerCase() || ''; bVal = b.clientKey?.toLowerCase() || ''; break;
                case 'platformType': aVal = a.platformType?.toLowerCase() || ''; bVal = b.platformType?.toLowerCase() || ''; break;
                case 'activeVersion': aVal = a.activeVersion || ''; bVal = b.activeVersion || ''; break;
                case 'observations': aVal = a.observations || ''; bVal = b.observations || ''; break;
                case 'isActive': aVal = a.isActive ? 1 : 0; bVal = b.isActive ? 1 : 0; break;
                case 'createdAt': aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); break;
                default: return 0;
            }
            if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredClients, sortColumn, sortDirection]);

    // Paginated data
    const paginatedClients = sortedClients.slice(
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
        loadClients();
    }, []);

    const loadClients = async () => {
        try {
            const data = await clientService.getAll();
            setClients(data);
        } catch (err) {
            console.error('Failed to load clients:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateClient = async () => {
        setError('');
        setSubmitting(true);

        try {
            await clientService.create({
                name: newClientName,
                clientKey: newClientKey || undefined,
                platformType: newPlatformType || undefined,
                activeVersion: newActiveVersion || undefined,
                observations: newObservations || undefined,
            });
            setShowModal(false);
            setNewClientName('');
            setNewClientKey('');
            setNewPlatformType('');
            setNewActiveVersion('');
            setNewObservations('');
            loadClients();
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { error?: { message?: string } } } })
                ?.response?.data?.error?.message || 'Falha ao criar cliente';
            setError(message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleActive = async (client: Client) => {
        try {
            if (client.isActive) {
                await clientService.deactivate(client.id);
            } else {
                await clientService.update(client.id, { isActive: true });
            }
            loadClients();
        } catch (err) {
            console.error('Failed to update client:', err);
        }
    };

    const handleOpenEditModal = (client: Client) => {
        setEditingClient(client);
        setEditClientName(client.name);
        setEditPlatformType(client.platformType || '');
        setEditActiveVersion(client.activeVersion || '');
        setEditObservations(client.observations || '');
        setError('');
        setShowEditModal(true);
    };

    const handleEditClient = async () => {
        if (!editingClient) return;

        setError('');
        setSubmitting(true);

        try {
            await clientService.update(editingClient.id, {
                name: editClientName,
                platformType: editPlatformType || undefined,
                activeVersion: editActiveVersion || undefined,
                observations: editObservations || undefined,
            });
            setShowEditModal(false);
            setEditingClient(null);
            setEditClientName('');
            setEditPlatformType('');
            setEditActiveVersion('');
            setEditObservations('');
            loadClients();
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { error?: { message?: string } } } })
                ?.response?.data?.error?.message || 'Falha ao atualizar cliente';
            setError(message);
        } finally {
            setSubmitting(false);
        }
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
                    <h1 className="page-title">Clientes</h1>
                    <p className="page-description">Gerencie as chaves de atualização dos clientes</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                    + Novo Cliente
                </button>
            </div>

            {/* Search and Toolbar */}
            <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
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
                        placeholder="Buscar cliente por nome, chave ou plataforma..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingLeft: '2.5rem' }}
                    />
                </div>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container" style={{ overflowX: 'auto' }}>
                    <table className="table">
                        <thead>
                            <tr>
                                <SortableHeader column="name" label="Nome" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="clientKey" label="Chave de Atualização" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="platformType" label="Tipo de Plataforma" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="activeVersion" label="Versão Ativa" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="observations" label="Observações" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="isActive" label="Status" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="createdAt" label="Criado em" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedClients.map((client) => (
                                <tr key={client.id}>
                                    <td style={{ fontWeight: 500 }}>{client.name}</td>
                                    <td>
                                        <code style={{ background: 'var(--color-bg-tertiary)', padding: '0.25rem 0.5rem', borderRadius: 'var(--radius-sm)' }}>
                                            {client.clientKey}
                                        </code>
                                    </td>
                                    <td>{client.platformType || '-'}</td>
                                    <td>{client.activeVersion || '-'}</td>
                                    <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {client.observations || '-'}
                                    </td>
                                    <td>
                                        <span className={`badge ${client.isActive ? 'badge-success' : 'badge-error'}`}>
                                            {client.isActive ? 'Ativo' : 'Inativo'}
                                        </span>
                                    </td>
                                    <td>{new Date(client.createdAt).toLocaleDateString('pt-BR')}</td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            {canEditClients && (
                                                <>
                                                    <button
                                                        className="btn btn-secondary"
                                                        onClick={() => handleOpenEditModal(client)}
                                                        style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem' }}
                                                    >
                                                        Editar
                                                    </button>
                                                    <button
                                                        className={`btn ${client.isActive ? 'btn-danger' : 'btn-success'}`}
                                                        onClick={() => handleToggleActive(client)}
                                                        style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem' }}
                                                    >
                                                        {client.isActive ? 'Desativar' : 'Ativar'}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {clients.length > 0 && (
                    <Pagination
                        currentPage={currentPage}
                        totalItems={sortedClients.length}
                        pageSize={pageSize}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={setPageSize}
                    />
                )}
                {clients.length === 0 && (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        Nenhum cliente cadastrado
                    </div>
                )}
            </div>

            {/* Create Client Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Novo Cliente</h2>
                            <span className="modal-close" onClick={() => setShowModal(false)}>&times;</span>
                        </div>

                        {error && (
                            <div className="badge badge-error" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                                {error}
                            </div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Nome do Cliente *</label>
                            <input
                                type="text"
                                className="form-input"
                                value={newClientName}
                                onChange={(e) => setNewClientName(e.target.value)}
                                placeholder="Ex: Empresa XYZ"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Chave de Atualização (Opcional)</label>
                            <input
                                type="text"
                                className="form-input"
                                value={newClientKey}
                                onChange={(e) => setNewClientKey(e.target.value)}
                                placeholder="Deixe vazio para gerar automaticamente"
                            />
                            <small style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                                Esta chave será usada pelo ERP do cliente para baixar relatórios
                            </small>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Tipo de Plataforma</label>
                            <select
                                className="form-input"
                                value={newPlatformType}
                                onChange={(e) => setNewPlatformType(e.target.value)}
                            >
                                <option value="">Selecione...</option>
                                {PLATFORM_TYPES.map((type) => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Versão Ativa</label>
                            <input
                                type="text"
                                className="form-input"
                                value={newActiveVersion}
                                onChange={(e) => setNewActiveVersion(e.target.value)}
                                placeholder="Ex: 1.0.0"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Observações</label>
                            <textarea
                                className="form-input"
                                value={newObservations}
                                onChange={(e) => setNewObservations(e.target.value)}
                                placeholder="Observações adicionais sobre o cliente..."
                                rows={3}
                                style={{ resize: 'vertical' }}
                            />
                        </div>

                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>
                                Cancelar
                            </button>
                            <button className="btn btn-primary" onClick={handleCreateClient} disabled={submitting || !newClientName}>
                                {submitting ? <span className="loader"></span> : 'Criar Cliente'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Client Modal */}
            {showEditModal && editingClient && (
                <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Editar Cliente</h2>
                            <span className="modal-close" onClick={() => setShowEditModal(false)}>&times;</span>
                        </div>

                        {error && (
                            <div className="badge badge-error" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                                {error}
                            </div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Nome do Cliente *</label>
                            <input
                                type="text"
                                className="form-input"
                                value={editClientName}
                                onChange={(e) => setEditClientName(e.target.value)}
                                placeholder="Ex: Empresa XYZ"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Chave de Atualização</label>
                            <input
                                type="text"
                                className="form-input"
                                value={editingClient.clientKey}
                                disabled
                                style={{ backgroundColor: 'var(--color-bg-tertiary)', cursor: 'not-allowed' }}
                            />
                            <small style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                                A chave de atualização não pode ser alterada
                            </small>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Tipo de Plataforma</label>
                            <select
                                className="form-input"
                                value={editPlatformType}
                                onChange={(e) => setEditPlatformType(e.target.value)}
                            >
                                <option value="">Selecione...</option>
                                {PLATFORM_TYPES.map((type) => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Versão Ativa</label>
                            <input
                                type="text"
                                className="form-input"
                                value={editActiveVersion}
                                onChange={(e) => setEditActiveVersion(e.target.value)}
                                placeholder="Ex: 1.0.0"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Observações</label>
                            <textarea
                                className="form-input"
                                value={editObservations}
                                onChange={(e) => setEditObservations(e.target.value)}
                                placeholder="Observações adicionais sobre o cliente..."
                                rows={3}
                                style={{ resize: 'vertical' }}
                            />
                        </div>

                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={() => setShowEditModal(false)}>
                                Cancelar
                            </button>
                            <button className="btn btn-primary" onClick={handleEditClient} disabled={submitting || !editClientName}>
                                {submitting ? <span className="loader"></span> : 'Salvar Alterações'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Clients;
