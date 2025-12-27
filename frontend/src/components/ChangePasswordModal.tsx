import React, { useState, FormEvent } from 'react';
import { authService } from '../services/authService';

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onClose }) => {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess(false);

        // Validate passwords match
        if (newPassword !== confirmPassword) {
            setError('As senhas não coincidem');
            return;
        }

        // Validate password length
        if (newPassword.length < 6) {
            setError('A nova senha deve ter pelo menos 6 caracteres');
            return;
        }

        setLoading(true);

        try {
            await authService.changePassword(currentPassword, newPassword);
            setSuccess(true);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');

            // Close modal after 2 seconds on success
            setTimeout(() => {
                onClose();
                setSuccess(false);
            }, 2000);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { error?: { message?: string } } } })
                ?.response?.data?.error?.message || 'Erro ao alterar senha';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setError('');
        setSuccess(false);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="modal-overlay" onClick={handleClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2 className="modal-title">Alterar Senha</h2>
                    <button className="modal-close" onClick={handleClose}>×</button>
                </div>

                <form onSubmit={handleSubmit}>
                    {error && (
                        <div className="badge badge-error" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="badge badge-success" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                            Senha alterada com sucesso!
                        </div>
                    )}

                    <div className="form-group">
                        <label className="form-label">Senha Atual</label>
                        <input
                            type="password"
                            className="form-input"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Digite sua senha atual"
                            required
                            disabled={loading || success}
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Nova Senha</label>
                        <input
                            type="password"
                            className="form-input"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Digite a nova senha"
                            required
                            disabled={loading || success}
                            minLength={6}
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Confirmar Nova Senha</label>
                        <input
                            type="password"
                            className="form-input"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirme a nova senha"
                            required
                            disabled={loading || success}
                            minLength={6}
                        />
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={loading}>
                            Cancelar
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={loading || success}>
                            {loading ? <span className="loader"></span> : 'Alterar Senha'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ChangePasswordModal;
