import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { applicationService } from '../services/applicationService';
import { publishService } from '../services/publishService';
import { clientService } from '../services/clientService';
import SortableHeader from '../components/SortableHeader';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import type { Application, ApplicationVersion, ApplicationFile, Client } from '../types';
import { useAuth } from '../contexts/AuthContext';

const ApplicationDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [application, setApplication] = useState<Application | null>(null);
    const [versions, setVersions] = useState<ApplicationVersion[]>([]);
    const [selectedVersion, setSelectedVersion] = useState<ApplicationVersion | null>(null);
    const [versionFiles, setVersionFiles] = useState<ApplicationFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingFiles, setLoadingFiles] = useState(false);
    const [updatingVisibility, setUpdatingVisibility] = useState(false);

    // Edit Application Modal State
    const [showEditModal, setShowEditModal] = useState(false);
    const [editDescription, setEditDescription] = useState('');
    const [savingApplication, setSavingApplication] = useState(false);

    // Edit Version Modal State
    const [showEditVersionModal, setShowEditVersionModal] = useState(false);
    const [editChangelog, setEditChangelog] = useState('');
    const [savingVersion, setSavingVersion] = useState(false);

    // Delete Version State
    const [deletingVersion, setDeletingVersion] = useState(false);

    // Render description state
    const [viewDescription, setViewDescription] = useState(false);

    // Validation Status State
    const [updatingValidation, setUpdatingValidation] = useState(false);

    // Replace Files Modal State
    const [showReplaceFilesModal, setShowReplaceFilesModal] = useState(false);
    const [replaceFiles, setReplaceFiles] = useState<File[]>([]);
    const [replacingFiles, setReplacingFiles] = useState(false);
    const [replaceDragOver, setReplaceDragOver] = useState(false);
    const replaceFileInputRef = useRef<HTMLInputElement>(null);

    // Files sorting state
    const [filesSortColumn, setFilesSortColumn] = useState<string | null>(null);
    const [filesSortDirection, setFilesSortDirection] = useState<'asc' | 'desc'>('asc');

    // Publish Modal State
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [clients, setClients] = useState<Client[]>([]);
    const [publishSelectedClientIds, setPublishSelectedClientIds] = useState<number[]>([]);
    const [publishAllClients, setPublishAllClients] = useState(false);
    const [publishDescription, setPublishDescription] = useState('Atualização');
    const [publishing, setPublishing] = useState(false);
    const [publishResult, setPublishResult] = useState<{ success: boolean; message: string } | null>(null);

    const canManage = user?.role === 'admin' || user?.role === 'developer';
    const canValidate = user?.role === 'admin' || user?.role === 'developer' || user?.role === 'qa';

    useEffect(() => {
        if (id) {
            loadApplication(parseInt(id, 10));
        }
    }, [id]);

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

    const loadApplication = async (applicationId: number) => {
        try {
            const [appData, versionsData] = await Promise.all([
                applicationService.getById(applicationId),
                applicationService.getVersions(applicationId),
            ]);
            setApplication(appData);
            setVersions(versionsData);

            if (versionsData.length > 0) {
                selectVersion(versionsData[0]);
            } else {
                setSelectedVersion(null);
            }
        } catch (err) {
            console.error('Failed to load application:', err);
            navigate('/applications');
        } finally {
            setLoading(false);
        }
    };

    const selectVersion = async (version: ApplicationVersion) => {
        setSelectedVersion(version);
        setLoadingFiles(true);
        try {
            const files = await applicationService.getVersionFiles(version.id);
            setVersionFiles(files);
        } catch (err) {
            console.error('Failed to load version files:', err);
            setVersionFiles([]);
        } finally {
            setLoadingFiles(false);
        }
    };

    const handleDownload = async () => {
        if (!application) return;

        try {
            const blob = await applicationService.download([application.id]);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${application.name}.zip`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('Falha ao baixar arquivo');
        }
    };

    const handleVersionDownload = async () => {
        if (!selectedVersion) return;

        try {
            const blob = await applicationService.downloadVersion(selectedVersion.id);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const contentType = blob.type;
            const isZip = contentType === 'application/zip';
            const ext = isZip ? '.zip' : '';
            a.download = `${application?.name || 'application'}_v${selectedVersion.versionNumber}${ext}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('Falha ao baixar arquivo da versão');
        }
    };

    const handleToggleVisibility = async () => {
        if (!application || updatingVisibility) return;

        setUpdatingVisibility(true);
        try {
            const updated = await applicationService.updateSupportVisible(application.id, !application.supportVisible);
            setApplication(updated);
        } catch (err) {
            console.error('Failed to update visibility:', err);
            alert('Falha ao atualizar visibilidade');
        } finally {
            setUpdatingVisibility(false);
        }
    };

    // Edit Application Handlers
    const openEditModal = () => {
        if (!application) return;
        setEditDescription(application.description || '');
        setShowEditModal(true);
    };

    const handleSaveApplication = async () => {
        if (!application) return;

        setSavingApplication(true);
        try {
            const updated = await applicationService.updateApplication(application.id, {
                description: editDescription,
            });
            setApplication(updated);
            setShowEditModal(false);
        } catch (err) {
            console.error('Failed to update application:', err);
            alert('Falha ao atualizar aplicação');
        } finally {
            setSavingApplication(false);
        }
    };

    // Edit Version Handlers
    const openEditVersionModal = () => {
        if (!selectedVersion) return;
        setEditChangelog(selectedVersion.changelog);
        setShowEditVersionModal(true);
    };

    const handleSaveVersion = async () => {
        if (!selectedVersion) return;

        setSavingVersion(true);
        try {
            const updatedVersion = await applicationService.updateVersion(selectedVersion.id, editChangelog);
            setVersions(prev => prev.map(v => v.id === updatedVersion.id ? updatedVersion : v));
            setSelectedVersion(updatedVersion);
            setShowEditVersionModal(false);
        } catch (err) {
            console.error('Failed to update version:', err);
            alert('Falha ao atualizar versão');
        } finally {
            setSavingVersion(false);
        }
    };

    // Delete Version Handler
    const handleDeleteVersion = async () => {
        if (!selectedVersion || !application) return;

        if (!confirm(`Deseja realmente excluir a versão ${selectedVersion.versionNumber}? Esta ação não pode ser desfeita.`)) {
            return;
        }

        setDeletingVersion(true);
        try {
            await applicationService.deleteVersion(selectedVersion.id);

            const versionsData = await applicationService.getVersions(application.id);
            setVersions(versionsData);

            if (versionsData.length > 0) {
                selectVersion(versionsData[0]);
            } else {
                setSelectedVersion(null);
                setVersionFiles([]);
            }
        } catch (err) {
            console.error('Failed to delete version:', err);
            alert('Falha ao excluir versão');
        } finally {
            setDeletingVersion(false);
        }
    };

    // Handle Validation Status Update
    const handleApproveVersion = async () => {
        if (!selectedVersion || updatingValidation) return;

        setUpdatingValidation(true);
        try {
            const updatedVersion = await applicationService.updateValidationStatus(
                selectedVersion.id,
                'approved'
            );
            setVersions(prev => prev.map(v => v.id === updatedVersion.id ? updatedVersion : v));
            setSelectedVersion(updatedVersion);
        } catch (err) {
            console.error('Failed to approve version:', err);
            alert('Falha ao aprovar versão');
        } finally {
            setUpdatingValidation(false);
        }
    };

    // Handle Replace Files
    const handleReplaceFiles = async () => {
        if (!selectedVersion || replacingFiles || replaceFiles.length === 0) return;

        setReplacingFiles(true);
        try {
            const updatedVersion = await applicationService.replaceVersionFiles(
                selectedVersion.id,
                replaceFiles
            );
            setVersions(prev => prev.map(v => v.id === updatedVersion.id ? updatedVersion : v));
            setSelectedVersion(updatedVersion);
            const files = await applicationService.getVersionFiles(updatedVersion.id);
            setVersionFiles(files);
            setShowReplaceFilesModal(false);
            setReplaceFiles([]);
        } catch (err: any) {
            console.error('Failed to replace files:', err);
            alert(err.response?.data?.message || 'Falha ao substituir arquivos');
        } finally {
            setReplacingFiles(false);
        }
    };

    // Handle Publish Click - Check validation status before opening modal
    const handlePublishClick = () => {
        if (!selectedVersion) {
            alert('Nenhuma versão selecionada para publicar.');
            return;
        }

        if (selectedVersion.validationStatus === 'pending') {
            alert(`Não é possível publicar a versão ${selectedVersion.versionNumber}.\n\nA versão está pendente de validação. Aprove a versão antes de publicar.`);
            return;
        }

        setShowPublishModal(true);
    };

    // Publish handlers
    const handlePublish = async () => {
        if (!application || publishing) return;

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
                applicationIds: [application.id],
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

    const renderDescription = (text: string | null | undefined) => {
        if (!text) return 'Sem descrição';

        const maxLength = 250;
        if (text.length <= maxLength) {
            return text;
        }

        return (
            <>
                {text.substring(0, maxLength)}...
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        setViewDescription(true);
                    }}
                    style={{
                        border: 'none',
                        background: 'none',
                        color: 'var(--color-accent-primary)',
                        cursor: 'pointer',
                        padding: '0 4px',
                        fontSize: 'inherit',
                        fontWeight: 'inherit',
                        textDecoration: 'underline'
                    }}
                >
                    Ver mais
                </button>
            </>
        );
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
                <span className="loader"></span>
            </div>
        );
    }

    if (!application) {
        return (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                <p>Aplicação não encontrada</p>
                <Link to="/applications" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                    Voltar
                </Link>
            </div>
        );
    }

    return (
        <div>
            <div className="page-header" style={{ marginBottom: '0.1rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <Link to="/applications" className="btn btn-secondary" style={{ padding: '0.25rem 0.75rem' }}>
                            ← Voltar
                        </Link>
                        <h1 className="page-title" style={{ margin: 0 }}>{application.name}</h1>
                        <span
                            className="badge"
                            style={{
                                background: application.supportVisible ? '#dcfce7' : '#fee2e2',
                                color: application.supportVisible ? '#166534' : '#991b1b',
                            }}
                        >
                            {application.supportVisible ? 'Visível' : '🚫 Oculto'}
                        </span>
                        {canManage && (
                            <button
                                className="btn btn-secondary"
                                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                onClick={openEditModal}
                            >
                                ✏️ Editar
                            </button>
                        )}
                    </div>
                    <p className="page-description" style={{ marginTop: '0.5rem' }}>
                        {renderDescription(application.description)}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-success" onClick={handleDownload}>
                        ⬇ Download
                    </button>
                    {canManage && (
                        <>
                            <button className="btn btn-primary" onClick={handlePublishClick}>
                                📤 Publicar
                            </button>
                            <Link to={`/applications/upload?applicationId=${application.id}`} className="btn btn-success">
                                + Nova Versão
                            </Link>
                        </>
                    )}
                </div>
            </div>

            {/* Visibility Settings Card - Only for managers */}
            {canManage && (
                <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                            <h4 style={{ margin: 0, marginBottom: '0.25rem' }}>Visibilidade para Suporte</h4>
                            <small style={{ color: 'var(--color-text-muted)' }}>
                                Defina se esta aplicação será visível para usuários de suporte
                            </small>
                        </div>
                        <div
                            onClick={handleToggleVisibility}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                padding: '0.5rem 1rem',
                                background: application.supportVisible ? '#dcfce7' : '#fee2e2',
                                border: `1px solid ${application.supportVisible ? '#86efac' : '#fecaca'}`,
                                borderRadius: 'var(--radius-md)',
                                cursor: updatingVisibility ? 'wait' : 'pointer',
                                opacity: updatingVisibility ? 0.7 : 1,
                                transition: 'all 0.2s ease',
                            }}
                        >
                            {updatingVisibility ? (
                                <span className="loader" style={{ width: '20px', height: '20px' }}></span>
                            ) : (
                                <>
                                    <div style={{
                                        width: '44px',
                                        height: '24px',
                                        background: application.supportVisible ? '#22c55e' : '#d1d5db',
                                        borderRadius: '12px',
                                        position: 'relative',
                                        transition: 'background 0.2s ease',
                                    }}>
                                        <div style={{
                                            width: '20px',
                                            height: '20px',
                                            background: 'white',
                                            borderRadius: '50%',
                                            position: 'absolute',
                                            top: '2px',
                                            left: application.supportVisible ? '22px' : '2px',
                                            transition: 'left 0.2s ease',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                        }} />
                                    </div>
                                    <span style={{ fontWeight: 600, color: application.supportVisible ? '#166534' : '#991b1b' }}>
                                        {application.supportVisible ? 'Visível' : '🚫 Oculto'}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '1.5rem' }}>
                {/* Versions List */}
                <div className="card">
                    <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>Versões</h3>
                    {versions.length === 0 ? (
                        <p style={{ color: 'var(--color-text-muted)' }}>Nenhuma versão encontrada</p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {versions.map((version) => (
                                <div
                                    key={version.id}
                                    onClick={() => selectVersion(version)}
                                    style={{
                                        padding: '0.75rem',
                                        background: selectedVersion?.id === version.id
                                            ? 'var(--color-accent-primary)'
                                            : 'var(--color-bg-tertiary)',
                                        color: selectedVersion?.id === version.id ? 'white' : 'inherit',
                                        borderRadius: 'var(--radius-md)',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ fontWeight: 600 }}>v{version.versionNumber}</div>
                                        <span
                                            className={`badge ${version.validationStatus === 'approved' ? 'badge-success' : 'badge-warning'}`}
                                            style={{ fontSize: '0.65rem', padding: '0.15rem 0.4rem' }}
                                        >
                                            {version.validationStatus === 'approved' ? '✓' : '⏳'}
                                        </span>
                                    </div>
                                    <div style={{
                                        fontSize: '0.8rem',
                                        opacity: 0.8,
                                        marginTop: '0.25rem'
                                    }}>
                                        {new Date(version.uploadedAt).toLocaleDateString('pt-BR')}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Version Details */}
                <div className="card">
                    {selectedVersion ? (
                        <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <h3 style={{ marginTop: 0, marginBottom: '0.5rem' }}>
                                        Versão {selectedVersion.versionNumber}
                                    </h3>
                                    <span
                                        className={`badge ${selectedVersion.validationStatus === 'approved' ? 'badge-success' : 'badge-warning'}`}
                                        style={{ fontSize: '0.8rem' }}
                                    >
                                        {selectedVersion.validationStatus === 'approved' ? '✓ Aprovado' : '⏳ Pendente Validação'}
                                    </span>
                                    {selectedVersion.validationStatus === 'pending' && canValidate && (
                                        <button
                                            className="btn btn-success"
                                            style={{ marginLeft: '0.5rem', padding: '0.2rem 0.6rem', fontSize: '0.75rem' }}
                                            onClick={handleApproveVersion}
                                            disabled={updatingValidation}
                                        >
                                            {updatingValidation ? '...' : '✓ Aprovar'}
                                        </button>
                                    )}
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    <button
                                        className="btn btn-success"
                                        style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                        onClick={handleVersionDownload}
                                        title="Baixar arquivos"
                                    >
                                        ⬇ Download
                                    </button>
                                    {canManage && selectedVersion.validationStatus === 'approved' && (
                                        <button
                                            className="btn btn-primary"
                                            style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                            onClick={handlePublishClick}
                                            title="Publicar esta versão"
                                        >
                                            📤 Publicar
                                        </button>
                                    )}
                                    {canManage && (
                                        <>
                                            {selectedVersion.validationStatus === 'pending' && (
                                                <button
                                                    className="btn btn-secondary"
                                                    style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                                    onClick={() => {
                                                        setReplaceFiles([]);
                                                        setShowReplaceFilesModal(true);
                                                    }}
                                                    title="Substituir arquivos desta versão"
                                                >
                                                    🔄 Substituir Arquivos
                                                </button>
                                            )}
                                            <button
                                                className="btn btn-secondary"
                                                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                                onClick={openEditVersionModal}
                                            >
                                                ✏️ Editar
                                            </button>
                                            <button
                                                className="btn btn-error"
                                                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                                onClick={handleDeleteVersion}
                                                disabled={deletingVersion}
                                            >
                                                {deletingVersion ? '...' : '🗑️ Excluir'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div style={{ marginBottom: '1.5rem' }}>
                                <strong>Changelog:</strong>
                                <p style={{ marginTop: '0.5rem', color: 'var(--color-text-secondary)' }}>
                                    {selectedVersion.changelog}
                                </p>
                            </div>

                            <div style={{ marginBottom: '1rem' }}>
                                <strong>Arquivos ({versionFiles.length}):</strong>
                            </div>

                            {loadingFiles ? (
                                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                                    <span className="loader"></span>
                                </div>
                            ) : versionFiles.length === 0 ? (
                                <p style={{ color: 'var(--color-text-muted)' }}>
                                    Nenhum arquivo encontrado nesta versão
                                </p>
                            ) : (() => {
                                const sortedFiles = filesSortColumn
                                    ? [...versionFiles].sort((a, b) => {
                                        let aVal: string, bVal: string;
                                        switch (filesSortColumn) {
                                            case 'fileName': aVal = a.fileName.toLowerCase(); bVal = b.fileName.toLowerCase(); break;
                                            default: return 0;
                                        }
                                        if (aVal < bVal) return filesSortDirection === 'asc' ? -1 : 1;
                                        if (aVal > bVal) return filesSortDirection === 'asc' ? 1 : -1;
                                        return 0;
                                    })
                                    : versionFiles;

                                const handleFilesSort = (column: string) => {
                                    if (filesSortColumn === column) {
                                        setFilesSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
                                    } else {
                                        setFilesSortColumn(column);
                                        setFilesSortDirection('asc');
                                    }
                                };

                                return (
                                    <div className="table-container" style={{ overflowX: 'auto' }}>
                                        <table className="table">
                                            <thead>
                                                <tr>
                                                    <SortableHeader column="fileName" label="Arquivo" sortColumn={filesSortColumn} sortDirection={filesSortDirection} onSort={handleFilesSort} />
                                                    <th>Tamanho</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedFiles.map((file) => (
                                                    <tr key={file.id}>
                                                        <td>
                                                            <span style={{ marginRight: '0.5rem' }}>📎</span>
                                                            {file.fileName}
                                                        </td>
                                                        <td>
                                                            {file.fileSize ? `${(file.fileSize / 1024).toFixed(1)} KB` : '-'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                );
                            })()}
                        </>
                    ) : (
                        <p style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>
                            Selecione uma versão para ver os detalhes
                        </p>
                    )}
                </div>
            </div>

            {/* Edit Application Modal */}
            {showEditModal && (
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
                    onClick={() => setShowEditModal(false)}
                >
                    <div
                        className="card"
                        style={{ width: '500px', maxHeight: '80vh', overflow: 'auto' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 style={{ marginTop: 0 }}>Editar Aplicação</h3>

                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label className="form-label">Descrição</label>
                            <textarea
                                className="form-input"
                                value={editDescription}
                                onChange={e => setEditDescription(e.target.value)}
                                rows={3}
                                placeholder="Descrição da aplicação"
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowEditModal(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleSaveApplication}
                                disabled={savingApplication}
                            >
                                {savingApplication ? 'Salvando...' : 'Salvar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Version Modal */}
            {showEditVersionModal && (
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
                    onClick={() => setShowEditVersionModal(false)}
                >
                    <div
                        className="card"
                        style={{ width: '500px', maxHeight: '80vh', overflow: 'auto' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 style={{ marginTop: 0 }}>Editar Versão {selectedVersion?.versionNumber}</h3>

                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label className="form-label">Changelog</label>
                            <textarea
                                className="form-input"
                                value={editChangelog}
                                onChange={e => setEditChangelog(e.target.value)}
                                rows={4}
                                placeholder="Descreva as alterações desta versão"
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowEditVersionModal(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleSaveVersion}
                                disabled={savingVersion}
                            >
                                {savingVersion ? 'Salvando...' : 'Salvar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Replace Files Modal */}
            {showReplaceFilesModal && (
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
                    onClick={() => setShowReplaceFilesModal(false)}
                >
                    <div
                        className="card"
                        style={{ width: '500px', maxHeight: '80vh', overflow: 'auto' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 style={{ marginTop: 0 }}>Substituir Arquivos</h3>
                        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
                            Os arquivos existentes serão removidos e substituídos pelos novos.
                        </p>

                        <div
                            style={{
                                border: `2px dashed ${replaceDragOver ? 'var(--color-accent-primary)' : 'var(--color-border)'}`,
                                borderRadius: 'var(--radius-md)',
                                padding: '2rem',
                                textAlign: 'center',
                                marginBottom: '1rem',
                                cursor: 'pointer',
                                background: replaceDragOver ? 'var(--color-bg-tertiary)' : 'transparent',
                            }}
                            onDragOver={(e) => { e.preventDefault(); setReplaceDragOver(true); }}
                            onDragLeave={() => setReplaceDragOver(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setReplaceDragOver(false);
                                const files = Array.from(e.dataTransfer.files);
                                setReplaceFiles(files);
                            }}
                            onClick={() => replaceFileInputRef.current?.click()}
                        >
                            <input
                                type="file"
                                multiple
                                ref={replaceFileInputRef}
                                onChange={(e) => {
                                    if (e.target.files) {
                                        setReplaceFiles(Array.from(e.target.files));
                                    }
                                }}
                                style={{ display: 'none' }}
                            />
                            {replaceFiles.length > 0 ? (
                                <div>
                                    <p style={{ marginBottom: '0.5rem' }}>{replaceFiles.length} arquivo(s) selecionado(s)</p>
                                    {replaceFiles.map((f, i) => (
                                        <div key={i} style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                                            {f.name}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p>Arraste arquivos aqui ou clique para selecionar</p>
                            )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowReplaceFilesModal(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleReplaceFiles}
                                disabled={replacingFiles || replaceFiles.length === 0}
                            >
                                {replacingFiles ? 'Substituindo...' : 'Substituir Arquivos'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* View Description Modal */}
            {viewDescription && application?.description && (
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
                    onClick={() => setViewDescription(false)}
                >
                    <div
                        className="card"
                        style={{ width: '500px', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 style={{ marginTop: 0 }}>{application.name}</h3>
                        <div style={{
                            flex: 1,
                            overflowY: 'auto',
                            whiteSpace: 'pre-wrap',
                            color: 'var(--color-text-secondary)',
                            lineHeight: '1.6'
                        }}>
                            {application.description}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                            <button className="btn btn-secondary" onClick={() => setViewDescription(false)}>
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
                            📤 Publicar: {application.name}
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

export default ApplicationDetail;
