import React, { useState, useRef, FormEvent, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { reportService } from '../services/reportService';
import { clientService } from '../services/clientService';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import type { Client } from '../types';

const Upload: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const reportId = searchParams.get('reportId');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [type, setType] = useState<'global' | 'exclusive'>('global');
    const [supportVisible, setSupportVisible] = useState(true);
    const [versionNumber, setVersionNumber] = useState('');
    const [changelog, setChangelog] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [selectedClients, setSelectedClients] = useState<number[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [dragOver, setDragOver] = useState(false);

    // If editing existing report, disable name/type fields
    const isNewVersion = !!reportId;

    useEffect(() => {
        if (type === 'exclusive') {
            clientService.getAll().then(setClients).catch(console.error);
        }
    }, [type]);

    // Generate suggested version number (YYYYMMDD)
    useEffect(() => {
        if (!versionNumber) {
            const today = new Date();
            const suggested = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
            setVersionNumber(suggested);
        }
    }, []);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const droppedFiles = Array.from(e.dataTransfer.files);
        setFiles(prev => [...prev, ...droppedFiles]);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const selectedFiles = Array.from(e.target.files);
            setFiles(prev => [...prev, ...selectedFiles]);
        }
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const getFileIcon = (filename: string) => {
        if (filename.endsWith('.jrxml')) return '📄';
        if (filename.endsWith('.jasper')) return '📦';
        if (filename.match(/\.(png|jpg|jpeg|gif|bmp|svg)$/i)) return '🖼️';
        return '📎';
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');

        if (files.length === 0) {
            setError('Selecione pelo menos um arquivo');
            return;
        }

        if (!versionNumber.trim()) {
            setError('Número da versão é obrigatório');
            return;
        }

        if (!isNewVersion && type === 'exclusive' && selectedClients.length === 0) {
            setError('Selecione pelo menos um cliente para relatórios exclusivos');
            return;
        }

        setLoading(true);

        try {
            if (isNewVersion) {
                await reportService.uploadVersion(
                    parseInt(reportId, 10),
                    versionNumber,
                    changelog,
                    files
                );
            } else {
                await reportService.create(
                    {
                        name,
                        description: description || undefined,
                        type,
                        supportVisible,
                        clientIds: type === 'exclusive' ? selectedClients : undefined,
                        versionNumber,
                        changelog,
                    },
                    files
                );
            }
            navigate('/reports');
        } catch (err: unknown) {
            const errorData = (err as { response?: { data?: { error?: { message?: string; originalMessage?: string } } } })
                ?.response?.data?.error;

            let message = errorData?.message || 'Falha ao enviar arquivos';

            // Check for duplicate version error
            if (errorData?.originalMessage?.includes('Duplicate entry') &&
                errorData?.originalMessage?.includes('report_version_unique')) {
                message = `Esta versão já existe para este relatório. Por favor, use um número de versão diferente.`;
            }

            setError(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <div className="page-header" style={{ marginBottom: '0.1rem' }}>
                <div>
                    <h1 className="page-title">
                        {isNewVersion ? 'Nova Versão' : 'Upload de Relatório'}
                    </h1>
                    <p className="page-description">
                        {isNewVersion
                            ? 'Adicione uma nova versão ao relatório'
                            : 'Faça upload de um novo relatório JasperReports'}
                    </p>
                </div>
            </div>

            <div className="card" style={{ maxWidth: '800px' }}>
                <form onSubmit={handleSubmit}>
                    {error && (
                        <div className="badge badge-error" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                            {error}
                        </div>
                    )}

                    {!isNewVersion && (
                        <>
                            <div className="form-group">
                                <label className="form-label">Nome do Relatório *</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Ex: vendas.mensal"
                                    required
                                />
                                <small style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                                    Use apenas letras, números, pontos, underscores e hífens
                                </small>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Descrição</label>
                                <textarea
                                    className="form-input"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Descrição do relatório..."
                                    rows={2}
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Tipo de Relatório *</label>
                                <div className="type-selector">
                                    <div
                                        className={`type-option ${type === 'global' ? 'selected' : ''}`}
                                        onClick={() => setType('global')}
                                    >
                                        <div className="type-option-title">🌍 Global (Padrão)</div>
                                        <div className="type-option-desc">Funciona em qualquer cliente</div>
                                    </div>
                                    <div
                                        className={`type-option ${type === 'exclusive' ? 'selected' : ''}`}
                                        onClick={() => setType('exclusive')}
                                    >
                                        <div className="type-option-title">🔒 Exclusivo</div>
                                        <div className="type-option-desc">Desenvolvido sob medida</div>
                                    </div>
                                </div>
                            </div>

                            {type === 'exclusive' && (
                                <div className="form-group">
                                    <label className="form-label">Clientes Autorizados *</label>
                                    <MultiSelectDropdown
                                        options={clients.map(c => ({ id: c.id, label: `${c.name} (${c.clientKey})` }))}
                                        selectedIds={selectedClients}
                                        onChange={setSelectedClients}
                                        placeholder="Selecione os clientes..."
                                    />
                                    {selectedClients.length > 0 && (
                                        <small style={{ color: 'var(--color-text-muted)', marginTop: '0.5rem', display: 'block' }}>
                                            {selectedClients.length} cliente(s) selecionado(s)
                                        </small>
                                    )}
                                </div>
                            )}

                            <div className="form-group">
                                <label className="form-label">Visibilidade para Suporte</label>
                                <div
                                    onClick={() => setSupportVisible(!supportVisible)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        padding: '0.75rem 1rem',
                                        background: supportVisible ? '#dcfce7' : '#fee2e2',
                                        border: `1px solid ${supportVisible ? '#86efac' : '#fecaca'}`,
                                        borderRadius: 'var(--radius-md)',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    <div style={{
                                        width: '44px',
                                        height: '24px',
                                        background: supportVisible ? '#22c55e' : '#d1d5db',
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
                                            left: supportVisible ? '22px' : '2px',
                                            transition: 'left 0.2s ease',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                        }} />
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 600, color: supportVisible ? '#166534' : '#991b1b' }}>
                                            {supportVisible ? '👁️ Visível para Suporte' : '🚫 Oculto para Suporte'}
                                        </div>
                                        <small style={{ color: supportVisible ? '#15803d' : '#b91c1c' }}>
                                            {supportVisible
                                                ? 'Usuários de suporte poderão ver este relatório'
                                                : 'Este relatório não aparecerá para usuários de suporte'}
                                        </small>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    <div className="form-group">
                        <label className="form-label">Número da Versão *</label>
                        <input
                            type="text"
                            className="form-input"
                            value={versionNumber}
                            onChange={(e) => setVersionNumber(e.target.value)}
                            placeholder="Ex: 20251201"
                            required
                            style={{ maxWidth: '200px' }}
                        />
                        <small style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                            Formato sugerido: YYYYMMDD (ex: 20251201)
                        </small>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Arquivos (.jrxml, .jasper, imagens, outros) *</label>
                        <div
                            className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
                            onClick={() => fileInputRef.current?.click()}
                            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={handleDrop}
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
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept=".jrxml,.jasper,.png,.jpg,.jpeg,.gif,.bmp,.svg,.xml,.properties"
                            style={{ display: 'none' }}
                            onChange={handleFileSelect}
                        />

                        {/* File list */}
                        {files.length > 0 && (
                            <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--color-bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
                                <div style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
                                    {files.length} arquivo(s) selecionado(s):
                                </div>
                                {files.map((file, index) => (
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
                                            {getFileIcon(file.name)} {file.name}
                                            <small style={{ color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                                                ({(file.size / 1024).toFixed(1)} KB)
                                            </small>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => removeFile(index)}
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

                    <div className="form-group">
                        <label className="form-label">Changelog *</label>
                        <textarea
                            className="form-input"
                            value={changelog}
                            onChange={(e) => setChangelog(e.target.value)}
                            placeholder="Descreva as alterações desta versão..."
                            rows={3}
                            required
                        />
                    </div>

                    <div className="modal-actions" style={{ marginTop: '2rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/reports')}>
                            Cancelar
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={loading}>
                            {loading ? <span className="loader"></span> : 'Fazer Upload'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default Upload;
