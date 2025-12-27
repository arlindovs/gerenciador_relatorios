import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { reportService } from '../services/reportService';
import { clientService } from '../services/clientService';
import { publishService } from '../services/publishService';
import SortableHeader from '../components/SortableHeader';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import type { Report, ReportVersion, ReportFile, Client } from '../types';
import { useAuth } from '../contexts/AuthContext';

const ReportDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [report, setReport] = useState<Report | null>(null);
    const [versions, setVersions] = useState<ReportVersion[]>([]);
    const [selectedVersion, setSelectedVersion] = useState<ReportVersion | null>(null);
    const [versionFiles, setVersionFiles] = useState<ReportFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingFiles, setLoadingFiles] = useState(false);
    const [updatingVisibility, setUpdatingVisibility] = useState(false);

    // Edit Report Modal State
    const [showEditReportModal, setShowEditReportModal] = useState(false);
    const [editDescription, setEditDescription] = useState('');
    const [editType, setEditType] = useState<'global' | 'exclusive'>('global');
    const [editClientIds, setEditClientIds] = useState<number[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [savingReport, setSavingReport] = useState(false);

    // Edit Version Modal State
    const [showEditVersionModal, setShowEditVersionModal] = useState(false);
    const [editChangelog, setEditChangelog] = useState('');
    const [savingVersion, setSavingVersion] = useState(false);

    // Delete Version State
    const [deletingVersion, setDeletingVersion] = useState(false);

    // Render description state
    const [viewDescription, setViewDescription] = useState(false);

    // Publish Modal State
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [publishSelectedClientIds, setPublishSelectedClientIds] = useState<number[]>([]);
    const [publishAllClients, setPublishAllClients] = useState(false);
    const [publishDescription, setPublishDescription] = useState('Atualização');
    const [publishing, setPublishing] = useState(false);
    const [publishResult, setPublishResult] = useState<{ success: boolean; message: string } | null>(null);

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

    const canManage = user?.role === 'admin' || user?.role === 'developer';
    const canValidate = user?.role === 'admin' || user?.role === 'developer' || user?.role === 'qa';

    useEffect(() => {
        if (id) {
            loadReport(parseInt(id, 10));
        }
    }, [id]);

    useEffect(() => {
        // Load clients when needed for exclusive type or publishing
        if ((showEditReportModal || showPublishModal) && clients.length === 0) {
            loadClients();
        }
    }, [showEditReportModal, showPublishModal]);

    const loadClients = async () => {
        try {
            const data = await clientService.getAll();
            setClients(data.filter(c => c.isActive));
        } catch (err) {
            console.error('Failed to load clients:', err);
        }
    };

    const loadReport = async (reportId: number) => {
        try {
            const [reportData, versionsData] = await Promise.all([
                reportService.getById(reportId),
                reportService.getVersions(reportId),
            ]);
            setReport(reportData);
            setVersions(versionsData);

            // Select latest version by default
            if (versionsData.length > 0) {
                selectVersion(versionsData[0]);
            } else {
                setSelectedVersion(null);
            }
        } catch (err) {
            console.error('Failed to load report:', err);
            navigate('/reports');
        } finally {
            setLoading(false);
        }
    };

    const selectVersion = async (version: ReportVersion) => {
        setSelectedVersion(version);
        setLoadingFiles(true);
        try {
            const files = await reportService.getVersionFiles(version.id);
            setVersionFiles(files);
        } catch (err) {
            console.error('Failed to load version files:', err);
            setVersionFiles([]);
        } finally {
            setLoadingFiles(false);
        }
    };

    const handleDownload = async (type: 'functional' | 'source') => {
        if (!report) return;

        try {
            const blob = await reportService.download([report.id], type);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${report.name}_${type}.zip`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('Falha ao baixar arquivo');
        }
    };

    const handleVersionDownload = async (type: 'functional' | 'source') => {
        if (!selectedVersion) return;

        try {
            const blob = await reportService.downloadVersion(selectedVersion.id, type);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            // Get extension from blob type or default to zip
            const contentType = blob.type;
            const isZip = contentType === 'application/zip';
            const ext = isZip ? '.zip' : (type === 'source' ? '.jrxml' : '.jasper');
            a.download = `${report?.name || 'report'}_v${selectedVersion.versionNumber}_${type}${ext}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (err) {
            console.error('Download failed:', err);
            alert('Falha ao baixar arquivo da versão');
        }
    };

    const getFileIcon = (fileType: string) => {
        switch (fileType) {
            case 'jrxml': return '📄';
            case 'jasper': return '📦';
            case 'image': return '🖼️';
            default: return '📎';
        }
    };

    const handleToggleVisibility = async () => {
        if (!report || updatingVisibility) return;

        setUpdatingVisibility(true);
        try {
            const updatedReport = await reportService.updateSupportVisible(report.id, !report.supportVisible);
            setReport(updatedReport);
        } catch (err) {
            console.error('Failed to update visibility:', err);
            alert('Falha ao atualizar visibilidade');
        } finally {
            setUpdatingVisibility(false);
        }
    };

    // Edit Report Handlers
    const openEditReportModal = () => {
        if (!report) return;
        setEditDescription(report.description || '');
        setEditType(report.type);
        setEditClientIds(report.assignedClients || []);
        setShowEditReportModal(true);
    };

    const handleSaveReport = async () => {
        if (!report) return;

        if (editType === 'exclusive' && editClientIds.length === 0) {
            alert('Selecione pelo menos um cliente para relatórios exclusivos');
            return;
        }

        setSavingReport(true);
        try {
            const updatedReport = await reportService.updateReport(report.id, {
                description: editDescription,
                type: editType,
                clientIds: editType === 'exclusive' ? editClientIds : undefined,
            });
            setReport(updatedReport);
            setShowEditReportModal(false);
        } catch (err) {
            console.error('Failed to update report:', err);
            alert('Falha ao atualizar relatório');
        } finally {
            setSavingReport(false);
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
            const updatedVersion = await reportService.updateVersion(selectedVersion.id, editChangelog);
            // Update in versions list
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
        if (!selectedVersion || !report) return;

        if (!confirm(`Deseja realmente excluir a versão ${selectedVersion.versionNumber}? Esta ação não pode ser desfeita.`)) {
            return;
        }

        setDeletingVersion(true);
        try {
            await reportService.deleteVersion(selectedVersion.id);

            // Reload versions
            const versionsData = await reportService.getVersions(report.id);
            setVersions(versionsData);

            // Select next version or clear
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

    const handleClientToggle = (clientId: number) => {
        setEditClientIds(prev =>
            prev.includes(clientId)
                ? prev.filter(id => id !== clientId)
                : [...prev, clientId]
        );
    };

    // Handle Validation Status Update
    const handleApproveVersion = async () => {
        if (!selectedVersion || updatingValidation) return;

        setUpdatingValidation(true);
        try {
            const updatedVersion = await reportService.updateValidationStatus(
                selectedVersion.id,
                'approved'
            );
            // Update in versions list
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
            const updatedVersion = await reportService.replaceVersionFiles(
                selectedVersion.id,
                replaceFiles
            );
            // Update in versions list
            setVersions(prev => prev.map(v => v.id === updatedVersion.id ? updatedVersion : v));
            setSelectedVersion(updatedVersion);
            // Reload files
            const files = await reportService.getVersionFiles(updatedVersion.id);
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

    const renderDescription = (text: string | null | undefined) => {
        if (!text) return 'Sem descrição';

        const maxLength = 250; // Larger limit for details page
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

    if (!report) {
        return (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                <p>Relatório não encontrado</p>
                <Link to="/reports" className="btn btn-primary" style={{ marginTop: '1rem' }}>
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
                        <Link to="/reports" className="btn btn-secondary" style={{ padding: '0.25rem 0.75rem' }}>
                            ← Voltar
                        </Link>
                        <h1 className="page-title" style={{ margin: 0 }}>{report.name}</h1>
                        <span className={`badge ${report.type === 'global' ? 'badge-primary' : 'badge-warning'}`}>
                            {report.type === 'global' ? 'Global' : 'Exclusivo'}
                        </span>
                        <span
                            className="badge"
                            style={{
                                background: report.supportVisible ? '#dcfce7' : '#fee2e2',
                                color: report.supportVisible ? '#166534' : '#991b1b',
                            }}
                        >
                            {report.supportVisible ? 'Visível' : '🚫 Oculto'}
                        </span>
                        {canManage && (
                            <button
                                className="btn btn-secondary"
                                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                onClick={openEditReportModal}
                            >
                                ✏️ Editar
                            </button>
                        )}
                    </div>
                    <p className="page-description" style={{ marginTop: '0.5rem' }}>
                        {renderDescription(report.description)}
                    </p>
                    {report.type === 'exclusive' && report.assignedClientNames && report.assignedClientNames.length > 0 && (
                        <p style={{ marginTop: '0.25rem', fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                            <strong>Clientes:</strong> {report.assignedClientNames.join(', ')}
                        </p>
                    )}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-success" onClick={() => handleDownload('functional')}>
                        ⬇ Funcional
                    </button>
                    {canManage && (
                        <>
                            <button className="btn btn-secondary" onClick={() => handleDownload('source')}>
                                ⬇ Fonte
                            </button>
                            <button className="btn btn-primary" onClick={handlePublishClick}>
                                📤 Publicar
                            </button>
                            <Link to={`/upload?reportId=${report.id}`} className="btn btn-success">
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
                                Defina se este relatório será visível para usuários de suporte
                            </small>
                        </div>
                        <div
                            onClick={handleToggleVisibility}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                padding: '0.5rem 1rem',
                                background: report.supportVisible ? '#dcfce7' : '#fee2e2',
                                border: `1px solid ${report.supportVisible ? '#86efac' : '#fecaca'}`,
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
                                        background: report.supportVisible ? '#22c55e' : '#d1d5db',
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
                                            left: report.supportVisible ? '22px' : '2px',
                                            transition: 'left 0.2s ease',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                        }} />
                                    </div>
                                    <span style={{ fontWeight: 600, color: report.supportVisible ? '#166534' : '#991b1b' }}>
                                        {report.supportVisible ? 'Visível' : '🚫 Oculto'}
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
                                        onClick={() => handleVersionDownload('functional')}
                                        title="Baixar arquivo funcional (.jasper)"
                                    >
                                        ⬇ Funcional
                                    </button>
                                    {canManage && (
                                        <>
                                            <button
                                                className="btn btn-primary"
                                                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                                onClick={() => handleVersionDownload('source')}
                                                title="Baixar arquivo fonte (.jrxml)"
                                            >
                                                ⬇ Fonte
                                            </button>
                                            <button
                                                className="btn btn-warning"
                                                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                                                onClick={handlePublishClick}
                                                title="Publicar esta versão"
                                            >
                                                📤 Publicar
                                            </button>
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
                                // Sorted files
                                const sortedFiles = filesSortColumn
                                    ? [...versionFiles].sort((a, b) => {
                                        let aVal: string, bVal: string;
                                        switch (filesSortColumn) {
                                            case 'fileName': aVal = a.fileName.toLowerCase(); bVal = b.fileName.toLowerCase(); break;
                                            case 'fileType': aVal = a.fileType.toLowerCase(); bVal = b.fileType.toLowerCase(); break;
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
                                                    <SortableHeader column="fileType" label="Tipo" sortColumn={filesSortColumn} sortDirection={filesSortDirection} onSort={handleFilesSort} />
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedFiles.map((file) => (
                                                    <tr key={file.id}>
                                                        <td>
                                                            <span style={{ marginRight: '0.5rem' }}>
                                                                {getFileIcon(file.fileType)}
                                                            </span>
                                                            {file.fileName}
                                                        </td>
                                                        <td>
                                                            <span className={`badge ${file.fileType === 'jrxml' ? 'badge-primary' :
                                                                file.fileType === 'jasper' ? 'badge-success' :
                                                                    file.fileType === 'image' ? 'badge-warning' : 'badge-secondary'
                                                                }`}>
                                                                {file.fileType.toUpperCase()}
                                                            </span>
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

            {/* Edit Report Modal */}
            {
                showEditReportModal && (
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
                        onClick={() => setShowEditReportModal(false)}
                    >
                        <div
                            className="card"
                            style={{ width: '500px', maxHeight: '80vh', overflow: 'auto' }}
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 style={{ marginTop: 0 }}>Editar Relatório</h3>

                            <div className="form-group" style={{ marginBottom: '1rem' }}>
                                <label className="form-label">Descrição</label>
                                <textarea
                                    className="form-input"
                                    value={editDescription}
                                    onChange={e => setEditDescription(e.target.value)}
                                    rows={3}
                                    placeholder="Descrição do relatório"
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: '1rem' }}>
                                <label className="form-label">Tipo</label>
                                <select
                                    className="form-input"
                                    value={editType}
                                    onChange={e => setEditType(e.target.value as 'global' | 'exclusive')}
                                >
                                    <option value="global">Global</option>
                                    <option value="exclusive">Exclusivo</option>
                                </select>
                            </div>

                            {editType === 'exclusive' && (
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">Clientes</label>
                                    <div style={{
                                        maxHeight: '200px',
                                        overflowY: 'auto',
                                        border: '1px solid var(--color-border)',
                                        borderRadius: 'var(--radius-md)',
                                        padding: '0.5rem',
                                    }}>
                                        {clients.map(client => (
                                            <label key={client.id} style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem',
                                                padding: '0.5rem',
                                                cursor: 'pointer',
                                            }}>
                                                <input
                                                    type="checkbox"
                                                    checked={editClientIds.includes(client.id)}
                                                    onChange={() => handleClientToggle(client.id)}
                                                />
                                                {client.name}
                                            </label>
                                        ))}
                                    </div>
                                    {editClientIds.length > 0 && (
                                        <small style={{ color: 'var(--color-text-muted)' }}>
                                            {editClientIds.length} cliente(s) selecionado(s)
                                        </small>
                                    )}
                                </div>
                            )}

                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => setShowEditReportModal(false)}
                                    disabled={savingReport}
                                >
                                    Cancelar
                                </button>
                                <button
                                    className="btn btn-primary"
                                    onClick={handleSaveReport}
                                    disabled={savingReport}
                                >
                                    {savingReport ? 'Salvando...' : 'Salvar'}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Edit Version Modal */}
            {
                showEditVersionModal && selectedVersion && (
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
                            style={{ width: '500px' }}
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 style={{ marginTop: 0 }}>Editar Versão {selectedVersion.versionNumber}</h3>

                            <div className="form-group" style={{ marginBottom: '1rem' }}>
                                <label className="form-label">Changelog</label>
                                <textarea
                                    className="form-input"
                                    value={editChangelog}
                                    onChange={e => setEditChangelog(e.target.value)}
                                    rows={5}
                                    placeholder="Descrição das alterações nesta versão"
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => setShowEditVersionModal(false)}
                                    disabled={savingVersion}
                                >
                                    Cancelar
                                </button>
                                <button
                                    className="btn btn-primary"
                                    onClick={handleSaveVersion}
                                    disabled={savingVersion || !editChangelog.trim()}
                                >
                                    {savingVersion ? 'Salvando...' : 'Salvar'}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Description Modal */}
            {
                viewDescription && report && (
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
                            style={{
                                width: '500px',
                                maxHeight: '80vh',
                                display: 'flex',
                                flexDirection: 'column',
                                position: 'relative'
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 style={{ marginTop: 0, paddingRight: '2rem' }}>{report.name}</h3>
                            <button
                                onClick={() => setViewDescription(false)}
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
                                {report.description}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => setViewDescription(false)}
                                >
                                    Fechar
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Publish Modal */}
            {
                showPublishModal && report && (() => {
                    // Get assigned client IDs (for exclusive reports)
                    const assignedClientIds = report.assignedClients || [];

                    // For exclusive reports, auto-populate selected clients
                    const isExclusive = report.type === 'exclusive' && assignedClientIds.length > 0;

                    // Initialize selected clients if modal just opened and it's exclusive only
                    if (showPublishModal && publishSelectedClientIds.length === 0 && !publishAllClients && isExclusive) {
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
                                reportIds: [report.id],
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
                                    📤 Publicar: {report.name}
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
                                            <strong>Tipo:</strong> {report.type === 'exclusive' ? 'Exclusivo' : 'Global'}
                                        </div>

                                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                                            <label className="form-label">
                                                Publicar para {report.type === 'global' && <span style={{ color: 'var(--color-warning)' }}>(obrigatório)</span>}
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
                                                    {isExclusive && publishSelectedClientIds.length > 0 && (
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
                })()
            }

            {/* Replace Files Modal */}
            {showReplaceFilesModal && selectedVersion && (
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
                        style={{ width: '600px', maxHeight: '80vh', overflow: 'auto' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 style={{ marginTop: 0 }}>Substituir Arquivos - Versão {selectedVersion.versionNumber}</h3>

                        <div style={{
                            padding: '0.75rem',
                            background: '#fef3c7',
                            border: '1px solid #f59e0b',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '1rem',
                            fontSize: '0.875rem',
                            color: '#92400e'
                        }}>
                            ⚠️ <strong>Atenção:</strong> Os arquivos atuais serão removidos e substituídos pelos novos.
                        </div>

                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label className="form-label">Arquivos (.jrxml, .jasper, imagens, outros) *</label>
                            <div
                                className={`upload-zone ${replaceDragOver ? 'drag-over' : ''}`}
                                onClick={() => replaceFileInputRef.current?.click()}
                                onDragOver={(e) => { e.preventDefault(); setReplaceDragOver(true); }}
                                onDragLeave={() => setReplaceDragOver(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setReplaceDragOver(false);
                                    const droppedFiles = Array.from(e.dataTransfer.files);
                                    setReplaceFiles(prev => [...prev, ...droppedFiles]);
                                }}
                            >
                                <div className="upload-icon">📁</div>
                                <div>
                                    <strong>Arraste os arquivos aqui</strong>
                                    <br />
                                    <small style={{ color: 'var(--color-text-muted)' }}>
                                        ou clique para selecionar (.jrxml, .jasper, imagens, etc.)
                                    </small>
                                </div>
                            </div>
                            <input
                                ref={replaceFileInputRef}
                                type="file"
                                multiple
                                accept=".jrxml,.jasper,.png,.jpg,.jpeg,.gif,.bmp,.svg,.xml,.properties"
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                    if (e.target.files) {
                                        setReplaceFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                                    }
                                }}
                            />

                            {/* File list */}
                            {replaceFiles.length > 0 && (
                                <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--color-bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
                                    <div style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
                                        {replaceFiles.length} arquivo(s) selecionado(s):
                                    </div>
                                    {replaceFiles.map((file, index) => (
                                        <div key={index} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '0.5rem',
                                            background: 'var(--color-bg-primary)',
                                            borderRadius: 'var(--radius-sm)',
                                            marginBottom: '0.25rem'
                                        }}>
                                            <span>
                                                {file.name.endsWith('.jrxml') ? '📄' :
                                                    file.name.endsWith('.jasper') ? '📦' :
                                                        file.name.match(/\.(png|jpg|jpeg|gif|bmp|svg)$/i) ? '🖼️' : '📎'} {file.name}
                                                <small style={{ color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                                                    ({(file.size / 1024).toFixed(1)} KB)
                                                </small>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setReplaceFiles(prev => prev.filter((_, i) => i !== index))}
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    color: 'var(--color-error)',
                                                    cursor: 'pointer',
                                                    fontSize: '1.2rem'
                                                }}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowReplaceFilesModal(false)}
                                disabled={replacingFiles}
                            >
                                Cancelar
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleReplaceFiles}
                                disabled={replacingFiles || replaceFiles.length === 0}
                            >
                                {replacingFiles ? 'Substituindo...' : '🔄 Substituir'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default ReportDetail;
