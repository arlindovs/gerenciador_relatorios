import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { applicationService } from '../services/applicationService';
import type { Application } from '../types';

const ApplicationUpload: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const applicationId = searchParams.get('applicationId');

    const [existingApplication, setExistingApplication] = useState<Application | null>(null);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [supportVisible, setSupportVisible] = useState(true);
    const [versionNumber, setVersionNumber] = useState('');
    const [changelog, setChangelog] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dragOver, setDragOver] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (applicationId) {
            loadApplication(parseInt(applicationId, 10));
        }
    }, [applicationId]);

    const loadApplication = async (id: number) => {
        try {
            const app = await applicationService.getById(id);
            setExistingApplication(app);
        } catch (err) {
            console.error('Failed to load application:', err);
            setError('Aplicação não encontrada');
        }
    };

    const handleFileChange = (newFiles: FileList | null) => {
        if (newFiles) {
            setFiles(prev => [...prev, ...Array.from(newFiles)]);
        }
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        handleFileChange(e.dataTransfer.files);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!versionNumber.trim()) {
            setError('Número da versão é obrigatório');
            return;
        }

        if (!changelog.trim()) {
            setError('Changelog é obrigatório');
            return;
        }

        if (files.length === 0) {
            setError('Selecione pelo menos um arquivo');
            return;
        }

        if (!existingApplication && !name.trim()) {
            setError('Nome da aplicação é obrigatório');
            return;
        }

        setUploading(true);

        try {
            if (existingApplication) {
                // Upload new version
                await applicationService.uploadVersion(
                    existingApplication.id,
                    versionNumber,
                    changelog,
                    files
                );
                navigate(`/applications/${existingApplication.id}`);
            } else {
                // Create new application
                const newApp = await applicationService.create(
                    {
                        name,
                        description: description || undefined,
                        supportVisible,
                        versionNumber,
                        changelog,
                    },
                    files
                );
                navigate(`/applications/${newApp.id}`);
            }
        } catch (err: any) {
            console.error('Upload failed:', err);
            setError(err.response?.data?.message || 'Falha ao enviar aplicação');
        } finally {
            setUploading(false);
        }
    };

    const isNewVersion = !!existingApplication;

    return (
        <div>
            <div className="page-header" style={{ marginBottom: '1.5rem' }}>
                <div>
                    <h1 className="page-title">
                        {isNewVersion ? `Nova Versão: ${existingApplication.name}` : 'Nova Aplicação'}
                    </h1>
                    <p className="page-description">
                        {isNewVersion
                            ? 'Faça upload de uma nova versão para esta aplicação'
                            : 'Cadastre uma nova aplicação no sistema'}
                    </p>
                </div>
                <Link to="/applications" className="btn btn-secondary">
                    ← Voltar
                </Link>
            </div>

            <div className="card">
                <form onSubmit={handleSubmit}>
                    {error && (
                        <div style={{
                            background: '#fee2e2',
                            color: '#991b1b',
                            padding: '1rem',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '1.5rem',
                        }}>
                            {error}
                        </div>
                    )}

                    {/* Application Info (only for new applications) */}
                    {!isNewVersion && (
                        <>
                            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                <label className="form-label">Nome da Aplicação *</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Ex: Sistema de Backup"
                                    required
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                <label className="form-label">Descrição</label>
                                <textarea
                                    className="form-input"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={3}
                                    placeholder="Descrição da aplicação"
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                <label className="form-label">Visibilidade</label>
                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                        <input
                                            type="radio"
                                            name="visibility"
                                            checked={supportVisible}
                                            onChange={() => setSupportVisible(true)}
                                        />
                                        <span
                                            className="badge"
                                            style={{ background: '#dcfce7', color: '#166534' }}
                                        >
                                            Visível
                                        </span>
                                        <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                                            Visível para suporte
                                        </span>
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                        <input
                                            type="radio"
                                            name="visibility"
                                            checked={!supportVisible}
                                            onChange={() => setSupportVisible(false)}
                                        />
                                        <span
                                            className="badge"
                                            style={{ background: '#fee2e2', color: '#991b1b' }}
                                        >
                                            🚫 Oculto
                                        </span>
                                        <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                                            Apenas desenvolvedores/admin
                                        </span>
                                    </label>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Version Info */}
                    <div style={{
                        background: 'var(--color-bg-secondary)',
                        padding: '1.5rem',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: '1.5rem',
                    }}>
                        <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>Informações da Versão</h3>

                        <div className="form-group" style={{ marginBottom: '1rem' }}>
                            <label className="form-label">Número da Versão *</label>
                            <input
                                type="text"
                                className="form-input"
                                value={versionNumber}
                                onChange={(e) => setVersionNumber(e.target.value)}
                                placeholder="Ex: 20251219 ou 1.0.0"
                                required
                            />
                            <small style={{ color: 'var(--color-text-muted)' }}>
                                Formato recomendado: YYYYMMDD (ex: 20251219)
                            </small>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Changelog *</label>
                            <textarea
                                className="form-input"
                                value={changelog}
                                onChange={(e) => setChangelog(e.target.value)}
                                rows={4}
                                placeholder="Descreva as alterações desta versão"
                                required
                            />
                        </div>
                    </div>

                    {/* File Upload */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>Arquivos</h3>

                        <div
                            style={{
                                border: `2px dashed ${dragOver ? 'var(--color-accent-primary)' : 'var(--color-border)'}`,
                                borderRadius: 'var(--radius-md)',
                                padding: '2rem',
                                textAlign: 'center',
                                cursor: 'pointer',
                                background: dragOver ? 'var(--color-bg-tertiary)' : 'transparent',
                                transition: 'all 0.2s ease',
                            }}
                            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <input
                                type="file"
                                multiple
                                ref={fileInputRef}
                                onChange={(e) => handleFileChange(e.target.files)}
                                style={{ display: 'none' }}
                            />
                            <svg width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ margin: '0 auto', color: 'var(--color-text-muted)', opacity: 0.5 }}>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                            </svg>
                            <p style={{ marginTop: '1rem', color: 'var(--color-text-muted)' }}>
                                Arraste arquivos aqui ou clique para selecionar
                            </p>
                        </div>

                        {files.length > 0 && (
                            <div style={{ marginTop: '1rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                    <strong>{files.length} arquivo(s) selecionado(s)</strong>
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                        onClick={() => setFiles([])}
                                    >
                                        Limpar todos
                                    </button>
                                </div>
                                <div style={{
                                    maxHeight: '200px',
                                    overflowY: 'auto',
                                    border: '1px solid var(--color-border)',
                                    borderRadius: 'var(--radius-md)',
                                }}>
                                    {files.map((file, index) => (
                                        <div
                                            key={index}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '0.5rem 0.75rem',
                                                borderBottom: index < files.length - 1 ? '1px solid var(--color-border)' : 'none',
                                            }}
                                        >
                                            <span style={{ fontSize: '0.875rem' }}>
                                                📎 {file.name}
                                                <span style={{ color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                                                    ({(file.size / 1024).toFixed(1)} KB)
                                                </span>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeFile(index)}
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    color: '#dc2626',
                                                    cursor: 'pointer',
                                                    padding: '0.25rem',
                                                }}
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Submit */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                        <Link to="/applications" className="btn btn-secondary">
                            Cancelar
                        </Link>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={uploading}
                        >
                            {uploading ? (
                                <>
                                    <span className="loader" style={{ width: '16px', height: '16px', marginRight: '0.5rem' }}></span>
                                    Enviando...
                                </>
                            ) : (
                                isNewVersion ? 'Enviar Nova Versão' : 'Criar Aplicação'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ApplicationUpload;
