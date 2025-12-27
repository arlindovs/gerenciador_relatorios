import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { reportService } from '../services/reportService';
import { clientService } from '../services/clientService';
import SortableHeader from '../components/SortableHeader';
import { Report, Client } from '../types';

const Dashboard: React.FC = () => {
    const { user } = useAuth();
    const [reports, setReports] = useState<Report[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);

    // Sorting state for recent reports
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    useEffect(() => {
        const loadData = async () => {
            try {
                const [reportsData, clientsData] = await Promise.all([
                    reportService.getAll(),
                    user?.role !== 'developer' ? clientService.getAll() : Promise.resolve([]),
                ]);
                setReports(reportsData);
                setClients(clientsData);
            } catch (err) {
                console.error('Failed to load dashboard data:', err);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [user?.role]);

    const globalReports = reports.filter(r => r.type === 'global');
    const exclusiveReports = reports.filter(r => r.type === 'exclusive');
    const activeClients = clients.filter(c => c.isActive);

    // Sorted and limited recent reports
    const recentReports = useMemo(() => {
        const sorted = sortColumn
            ? [...reports].sort((a, b) => {
                let aVal: any, bVal: any;
                switch (sortColumn) {
                    case 'name': aVal = a.name.toLowerCase(); bVal = b.name.toLowerCase(); break;
                    case 'type': aVal = a.type; bVal = b.type; break;
                    case 'createdAt': aVal = new Date(a.createdAt).getTime(); bVal = new Date(b.createdAt).getTime(); break;
                    default: return 0;
                }
                if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
                if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
                return 0;
            })
            : reports;
        return sorted.slice(0, 5);
    }, [reports, sortColumn, sortDirection]);

    const handleSort = (column: string) => {
        if (sortColumn === column) {
            setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortColumn(column);
            setSortDirection('asc');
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
                    <h1 className="page-title">Dashboard</h1>
                    <p className="page-description">Bem-vindo, {user?.name}</p>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-value">{reports.length}</div>
                    <div className="stat-label">Total de Relatórios</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{globalReports.length}</div>
                    <div className="stat-label">Relatórios Globais</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{exclusiveReports.length}</div>
                    <div className="stat-label">Relatórios Exclusivos</div>
                </div>
                {user?.role !== 'developer' && (
                    <div className="stat-card">
                        <div className="stat-value">{activeClients.length}</div>
                        <div className="stat-label">Clientes Ativos</div>
                    </div>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem' }}>
                {/* Recent Reports */}
                <div className="card">
                    <div className="card-header">
                        <h2 className="card-title">Relatórios Recentes</h2>
                    </div>
                    {reports.length === 0 ? (
                        <p style={{ color: 'var(--color-text-muted)' }}>Nenhum relatório cadastrado</p>
                    ) : (
                        <table className="table">
                            <thead>
                                <tr>
                                    <SortableHeader column="name" label="Nome" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                    <SortableHeader column="type" label="Tipo" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                    <SortableHeader column="createdAt" label="Data" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} />
                                </tr>
                            </thead>
                            <tbody>
                                {recentReports.map((report) => (
                                    <tr key={report.id}>
                                        <td>{report.name}</td>
                                        <td>
                                            <span className={`badge ${report.type === 'global' ? 'badge-primary' : 'badge-warning'}`}>
                                                {report.type === 'global' ? 'Global' : 'Exclusivo'}
                                            </span>
                                        </td>
                                        <td>{new Date(report.createdAt).toLocaleDateString('pt-BR')}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Quick Actions */}
                <div className="card">
                    <div className="card-header">
                        <h2 className="card-title">Ações Rápidas</h2>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {(user?.role === 'developer' || user?.role === 'admin') && (
                            <a href="/upload" className="btn btn-primary" style={{ textAlign: 'center' }}>
                                <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ marginRight: '0.5rem' }}>
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                </svg>
                                Fazer Upload de Relatório
                            </a>
                        )}
                        {(user?.role === 'support' || user?.role === 'admin') && (
                            <>
                                <a href="/clients" className="btn btn-secondary" style={{ textAlign: 'center' }}>
                                    Gerenciar Clientes
                                </a>
                                <a href="/deployments" className="btn btn-secondary" style={{ textAlign: 'center' }}>
                                    Gerenciar Deploys
                                </a>
                            </>
                        )}
                        <a href="/reports" className="btn btn-secondary" style={{ textAlign: 'center' }}>
                            Ver Todos os Relatórios
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
