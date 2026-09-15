import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { MaterialsPage } from '@/pages/MaterialsPage';
import { LabourPage } from '@/pages/LabourPage';
import { MachineryPage } from '@/pages/MachineryPage';
import { SitesPage } from '@/pages/SitesPage';
import { UsersPage } from '@/pages/UsersPage';
import { AppLayout } from '@/components/Layout';
import { useAuthStore } from '@/features/auth/store';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="labour" element={<LabourPage />} />
        <Route path="materials" element={<MaterialsPage />} />
        <Route path="machinery" element={<MachineryPage />} />
        <Route path="sites" element={<RequireRole role="owner"><SitesPage /></RequireRole>} />
        <Route path="users" element={<RequireRole role="owner"><UsersPage /></RequireRole>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function RequireAuth({ children }: { children: JSX.Element }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireRole({ role, children }: { role: string; children: JSX.Element }) {
  const user = useAuthStore((s) => s.user);
  if (!user || user.role !== role) return <Navigate to="/" replace />;
  return children;
}
