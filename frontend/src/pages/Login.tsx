import React, { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Login: React.FC = () => {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showForgotPasswordPopup, setShowForgotPasswordPopup] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login(identifier, password);
            navigate('/');
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { error?: { message?: string } } } })
                ?.response?.data?.error?.message || 'Login failed';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <div className="login-logo">
                    <div className="sidebar-logo-icon">JR</div>
                </div>
                <h1 className="login-title">JasperReports Manager</h1>

                <form onSubmit={handleSubmit}>
                    {error && (
                        <div className="badge badge-error" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                            {error}
                        </div>
                    )}

                    <div className="form-group">
                        <label className="form-label">Login ou Email</label>
                        <input
                            type="text"
                            className="form-input"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="seu.login ou seu@email.com"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Senha</label>
                        <input
                            type="password"
                            className="form-input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                        />
                    </div>

                    <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
                        {loading ? <span className="loader"></span> : 'Entrar'}
                    </button>

                    <div className="login-links">
                        <button
                            type="button"
                            className="login-link"
                            onClick={() => setShowForgotPasswordPopup(true)}
                        >
                            Esqueci minha senha
                        </button>
                    </div>
                </form>
            </div>

            {/* Forgot Password Popup */}
            {showForgotPasswordPopup && (
                <div className="modal-overlay" onClick={() => setShowForgotPasswordPopup(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
                        <div className="modal-header">
                            <h2 className="modal-title">Esqueci minha senha</h2>
                            <button className="modal-close" onClick={() => setShowForgotPasswordPopup(false)}>×</button>
                        </div>
                        <div style={{ padding: '1rem 0', textAlign: 'center' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔐</div>
                            <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
                                Fale com o Administrador do sistema.
                            </p>
                            <button
                                className="btn btn-primary"
                                onClick={() => setShowForgotPasswordPopup(false)}
                                style={{ width: '100%' }}
                            >
                                Entendi
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Login;

