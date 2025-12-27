import React, { useEffect, useState, useMemo } from 'react';
import { userService } from '../services/userService';
import Pagination from '../components/Pagination';
import SortableHeader from '../components/SortableHeader';
import type { User, CreateUserData, UpdateUserData } from '../types';

const Users: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [formData, setFormData] = useState({
        name: '',
        login: '',
        email: '',
        password: '',
        role: 'support' as 'developer' | 'support' | 'admin' | 'qa',
        isActive: true,
    });
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState('');

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Sorting state
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    // Filtered data
    const filteredUsers = users.filter(user =>
        user.name.toLowerCase().includes(search.toLowerCase()) ||
        (user.login && user.login.toLowerCase().includes(search.toLowerCase())) ||
        user.email.toLowerCase().includes(search.toLowerCase())
    );

    // Sorted data
    const sortedUsers = useMemo(() => {
        if (!sortColumn) return filteredUsers;

        return [...filteredUsers].sort((a, b) => {
            let aVal: any, bVal: any;
            switch (sortColumn) {
                case 'name': aVal = a.name.toLowerCase(); bVal = b.name.toLowerCase(); break;
                case 'login': aVal = a.login?.toLowerCase() || ''; bVal = b.login?.toLowerCase() || ''; break;
                case 'email': aVal = a.email.toLowerCase(); bVal = b.email.toLowerCase(); break;
                case 'role': aVal = a.role; bVal = b.role; break;
                case 'isActive': aVal = a.isActive ? 1 : 0; bVal = b.isActive ? 1 : 0; break;
                case 'createdAt': aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); break;
                default: return 0;
            }
            if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredUsers, sortColumn, sortDirection]);

    // Paginated data
    const paginatedUsers = sortedUsers.slice(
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
        loadUsers();
    }, []);

    const loadUsers = async () => {
        try {
            const data = await userService.getAll();
            setUsers(data);
        } catch (err) {
            console.error('Failed to load users:', err);
        } finally {
            setLoading(false);
        }
    };

    const openCreateModal = () => {
        setEditingUser(null);
        setFormData({
            name: '',
            login: '',
            email: '',
            password: '',
            role: 'support',
            isActive: true,
        });
        setError('');
        setShowModal(true);
    };

    const openEditModal = (user: User) => {
        setEditingUser(user);
        setFormData({
            name: user.name,
            login: user.login || '',
            email: user.email,
            password: '',
            role: user.role,
            isActive: user.isActive,
        });
        setError('');
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSaving(true);

        try {
            if (editingUser) {
                const updateData: UpdateUserData = {
                    name: formData.name,
                    login: formData.login,
                    email: formData.email,
                    role: formData.role,
                    isActive: formData.isActive,
                };
                if (formData.password) {
                    updateData.password = formData.password;
                }
                await userService.update(editingUser.id, updateData);
            } else {
                const createData: CreateUserData = {
                    name: formData.name,
                    login: formData.login,
                    email: formData.email,
                    password: formData.password,
                    role: formData.role,
                };
                await userService.create(createData);
            }
            setShowModal(false);
            loadUsers();
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { error?: { message?: string } } } })
                ?.response?.data?.error?.message || 'Falha ao salvar usuário';
            setError(message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (user: User) => {
        if (!confirm(`Deseja realmente excluir o usuário "${user.name}"?`)) return;

        try {
            await userService.delete(user.id);
            loadUsers();
        } catch (err) {
            console.error('Failed to delete user:', err);
            alert('Falha ao excluir usuário');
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
                    <h1 className="page-title">Usuários</h1>
                    <p className="page-description">Gerencie os usuários do sistema</p>
                </div>
                <button className="btn btn-primary" onClick={openCreateModal}>
                    + Novo Usuário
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
                        placeholder="Buscar usuário por nome, login ou email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingLeft: '2.5rem' }}
                    />
                </div>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container">
                    <table className="table">
                        <thead>
                            <tr>
                                <SortableHeader column="name" label="Nome" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="login" label="Login" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="email" label="Email" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="role" label="Perfil" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="isActive" label="Status" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <SortableHeader column="createdAt" label="Criado em" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.length === 0 ? (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
                                        Nenhum usuário encontrado
                                    </td>
                                </tr>
                            ) : (
                                paginatedUsers.map((user) => (
                                    <tr key={user.id}>
                                        <td><strong>{user.name}</strong></td>
                                        <td><code>{user.login || '-'}</code></td>
                                        <td>{user.email}</td>
                                        <td>
                                            <span className={`badge ${user.role === 'admin' ? 'badge-error' :
                                                user.role === 'developer' ? 'badge-primary' :
                                                    user.role === 'qa' ? 'badge-warning' : 'badge-secondary'
                                                }`}>
                                                {user.role === 'admin' ? 'Admin' :
                                                    user.role === 'developer' ? 'Developer' :
                                                        user.role === 'qa' ? 'QA' : 'Support'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`badge ${user.isActive ? 'badge-success' : 'badge-error'}`}>
                                                {user.isActive ? 'Ativo' : 'Inativo'}
                                            </span>
                                        </td>
                                        <td>{new Date(user.createdAt).toLocaleDateString('pt-BR')}</td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <button
                                                    className="btn btn-secondary"
                                                    style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem' }}
                                                    onClick={() => openEditModal(user)}
                                                >
                                                    Editar
                                                </button>
                                                <button
                                                    className="btn btn-error"
                                                    style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem' }}
                                                    onClick={() => handleDelete(user)}
                                                >
                                                    Excluir
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {users.length > 0 && (
                    <Pagination
                        currentPage={currentPage}
                        totalItems={sortedUsers.length}
                        pageSize={pageSize}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={setPageSize}
                    />
                )}
            </div>

            {/* Modal */}
            {
                showModal && (
                    <div className="modal-overlay" onClick={() => setShowModal(false)}>
                        <div className="modal" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-header">
                                <h2 className="modal-title">
                                    {editingUser ? 'Editar Usuário' : 'Novo Usuário'}
                                </h2>
                                <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="modal-content">
                                    {error && (
                                        <div className="badge badge-error" style={{ width: '100%', padding: '0.75rem', marginBottom: '1rem', textTransform: 'none' }}>
                                            {error}
                                        </div>
                                    )}

                                    <div className="form-group">
                                        <label className="form-label">Nome *</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Login *</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.login}
                                            onChange={(e) => setFormData({ ...formData, login: e.target.value })}
                                            placeholder="usuario.login"
                                            required
                                        />
                                        <small style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                                            Usado para acessar o sistema junto com a senha
                                        </small>
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Email *</label>
                                        <input
                                            type="email"
                                            className="form-input"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">
                                            Senha {editingUser ? '(deixe em branco para manter)' : '*'}
                                        </label>
                                        <input
                                            type="password"
                                            className="form-input"
                                            value={formData.password}
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                            required={!editingUser}
                                            minLength={6}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Perfil *</label>
                                        <select
                                            className="form-input"
                                            value={formData.role}
                                            onChange={(e) => setFormData({ ...formData, role: e.target.value as 'developer' | 'support' | 'admin' | 'qa' })}
                                        >
                                            <option value="support">Support</option>
                                            <option value="qa">QA</option>
                                            <option value="developer">Developer</option>
                                            <option value="admin">Admin</option>
                                        </select>
                                    </div>

                                    {editingUser && (
                                        <div className="form-group">
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.isActive}
                                                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                                />
                                                Usuário Ativo
                                            </label>
                                        </div>
                                    )}
                                </div>
                                <div className="modal-actions">
                                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                                        Cancelar
                                    </button>
                                    <button type="submit" className="btn btn-primary" disabled={saving}>
                                        {saving ? <span className="loader"></span> : 'Salvar'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
        </div>
    );
};

export default Users;
