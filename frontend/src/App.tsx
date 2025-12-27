import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/Layout';
// TODO: AI Chat com Gemini - Funcionalidade em standby aguardando API paga
// A implementação está completa em /src/components/AIChatButton.tsx e AIChatWindow.tsx
// Backend em /backend/src/modules/chat/ - descomentar quando tiver API Key válida
// import AIChatButton from './components/AIChatButton';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Reports from './pages/Reports';
import ReportDetail from './pages/ReportDetail';
import Upload from './pages/Upload';
import Clients from './pages/Clients';
import Applications from './pages/Applications';
import ApplicationDetail from './pages/ApplicationDetail';
import ApplicationUpload from './pages/ApplicationUpload';

import Audit from './pages/Audit';
import Users from './pages/Users';
import './index.css';

const queryClient = new QueryClient();

// Protected Route wrapper
const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({
  children,
  roles
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <span className="loader"></span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return (
    <>
      {children}
      {/* TODO: Habilitar AI Chat quando API Key paga estiver disponível */}
      {/* <AIChatButton /> */}
    </>
  );
};

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <span className="loader"></span>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />
        <Route path="reports" element={<Reports />} />
        <Route path="reports/:id" element={
          <ProtectedRoute roles={['developer', 'support', 'admin', 'qa']}>
            <ReportDetail />
          </ProtectedRoute>
        } />
        <Route path="upload" element={
          <ProtectedRoute roles={['developer', 'admin']}>
            <Upload />
          </ProtectedRoute>
        } />
        <Route path="clients" element={
          <ProtectedRoute roles={['developer', 'support', 'admin']}>
            <Clients />
          </ProtectedRoute>
        } />

        <Route path="audit" element={
          <ProtectedRoute roles={['admin']}>
            <Audit />
          </ProtectedRoute>
        } />
        <Route path="users" element={
          <ProtectedRoute roles={['admin']}>
            <Users />
          </ProtectedRoute>
        } />
        <Route path="applications" element={<Applications />} />
        <Route path="applications/:id" element={
          <ProtectedRoute roles={['developer', 'support', 'admin', 'qa']}>
            <ApplicationDetail />
          </ProtectedRoute>
        } />
        <Route path="applications/upload" element={
          <ProtectedRoute roles={['developer', 'admin']}>
            <ApplicationUpload />
          </ProtectedRoute>
        } />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ThemeProvider>
            <AppRoutes />
          </ThemeProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
