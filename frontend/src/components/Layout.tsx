import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import ChangePasswordModal from './ChangePasswordModal';

const Layout: React.FC = () => {
    const { user, logout } = useAuth();
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const isSupport = user?.role === 'support' || user?.role === 'admin';
    const isDeveloper = user?.role === 'developer' || user?.role === 'admin';
    const isAdmin = user?.role === 'admin';

    return (
        <div className={`app-container ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            {/* Sidebar */}
            <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
                <div className="sidebar-logo">
                    <div className="sidebar-logo-icon">JR</div>
                    {!sidebarCollapsed && <span className="sidebar-logo-text">JasperReports</span>}
                    <button
                        className="sidebar-toggle"
                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                        title={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
                    >
                        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            {sidebarCollapsed ? (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                            ) : (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                            )}
                        </svg>
                    </button>
                </div>

                <nav className="sidebar-nav">
                    <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Dashboard">
                        <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                        </svg>
                        {!sidebarCollapsed && 'Dashboard'}
                    </NavLink>

                    <NavLink to="/reports" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Relatórios">
                        <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {!sidebarCollapsed && 'Relatórios'}
                    </NavLink>

                    <NavLink to="/applications" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Aplicações">
                        <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        {!sidebarCollapsed && 'Aplicações'}
                    </NavLink>

                    {isDeveloper && (
                        <NavLink to="/upload" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Upload">
                            <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                            {!sidebarCollapsed && 'Upload'}
                        </NavLink>
                    )}

                    {/* Clientes - visível para developer, support e admin */}
                    {(isDeveloper || isSupport) && (
                        <NavLink to="/clients" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Clientes">
                            <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            {!sidebarCollapsed && 'Clientes'}
                        </NavLink>
                    )}

                    {/* Auditoria - apenas admin */}
                    {isAdmin && (
                        <NavLink to="/audit" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Auditoria">
                            <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                            </svg>
                            {!sidebarCollapsed && 'Auditoria'}
                        </NavLink>
                    )}

                    {isAdmin && (
                        <NavLink to="/users" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title="Usuários">
                            <svg className="nav-item-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                            {!sidebarCollapsed && 'Usuários'}
                        </NavLink>
                    )}


                </nav>

                {!sidebarCollapsed && <div className="sidebar-theme-selector" style={{ padding: '0 var(--spacing-md)', marginBottom: 'var(--spacing-md)' }}>
                    <div style={{
                        display: 'flex',
                        background: 'var(--color-bg-tertiary)',
                        padding: '4px',
                        borderRadius: 'var(--radius-md)',
                        gap: '2px'
                    }}>
                        <button
                            onClick={() => setTheme('light')}
                            title="Claro"
                            style={{
                                flex: 1,
                                border: 'none',
                                background: theme === 'light' ? 'var(--color-bg-card)' : 'transparent',
                                color: theme === 'light' ? 'var(--color-accent-primary)' : 'var(--color-text-secondary)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '4px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: theme === 'light' ? 'var(--shadow-sm)' : 'none',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                        </button>
                        <button
                            onClick={() => setTheme('dark')}
                            title="Escuro"
                            style={{
                                flex: 1,
                                border: 'none',
                                background: theme === 'dark' ? 'var(--color-bg-card)' : 'transparent',
                                color: theme === 'dark' ? 'var(--color-accent-primary)' : 'var(--color-text-secondary)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '4px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: theme === 'dark' ? 'var(--shadow-sm)' : 'none',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                            </svg>
                        </button>
                        <button
                            onClick={() => setTheme('black')}
                            title="Escuro (OLED)"
                            style={{
                                flex: 1,
                                border: 'none',
                                background: theme === 'black' ? 'var(--color-bg-card)' : 'transparent',
                                color: theme === 'black' ? 'var(--color-accent-primary)' : 'var(--color-text-secondary)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '4px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: theme === 'black' ? 'var(--shadow-sm)' : 'none',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" />
                                <circle cx="12" cy="12" r="5" />
                            </svg>
                        </button>
                    </div>
                </div>}

                <div className="sidebar-user">
                    <div className="user-avatar">
                        {user?.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    {!sidebarCollapsed && (
                        <div className="sidebar-user-info">
                            <div className="sidebar-user-name">{user?.name || 'Usuário'}</div>
                            <div className="sidebar-user-role">{user?.role}</div>
                        </div>
                    )}
                    <button className="btn-icon" onClick={() => setShowChangePasswordModal(true)} title="Alterar Senha">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                        </svg>
                    </button>
                    <button className="btn-icon" onClick={handleLogout} title="Sair">
                        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                <Outlet />
            </main>

            {/* Change Password Modal */}
            <ChangePasswordModal
                isOpen={showChangePasswordModal}
                onClose={() => setShowChangePasswordModal(false)}
            />
        </div>
    );
};

export default Layout;

