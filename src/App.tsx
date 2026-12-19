import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ProtectedRoute, getDefaultRouteForRole } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ChangePasswordPage } from '@/pages/auth/ChangePasswordPage';
import { QrCustomerMenuPage } from '@/pages/qr/QrCustomerMenuPage';

const SuperadminPage = lazy(() => import('@/pages/superadmin/SuperadminPage').then((m) => ({ default: m.SuperadminPage })));
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const PosPage = lazy(() => import('@/pages/pos/PosPage').then((m) => ({ default: m.PosPage })));
const TablesPage = lazy(() => import('@/pages/tables/TablesPage').then((m) => ({ default: m.TablesPage })));
const OrdersPage = lazy(() => import('@/pages/orders/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const KitchenPage = lazy(() => import('@/pages/kitchen/KitchenPage').then((m) => ({ default: m.KitchenPage })));
const CashPage = lazy(() => import('@/pages/cash/CashPage').then((m) => ({ default: m.CashPage })));
const ProductsPage = lazy(() => import('@/pages/products/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const RecipesPage = lazy(() => import('@/pages/recipes/RecipesPage').then((m) => ({ default: m.RecipesPage })));
const InventoryPage = lazy(() => import('@/pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const PurchasesPage = lazy(() => import('@/pages/purchases/PurchasesPage').then((m) => ({ default: m.PurchasesPage })));
const ExpensesPage = lazy(() => import('@/pages/expenses/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const FinancePage = lazy(() => import('@/pages/finance/FinancePage').then((m) => ({ default: m.FinancePage })));
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const EmployeesPage = lazy(() => import('@/pages/employees/EmployeesPage').then((m) => ({ default: m.EmployeesPage })));
const AuditPage = lazy(() => import('@/pages/audit/AuditPage').then((m) => ({ default: m.AuditPage })));
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function HomeRedirect() {
  const { profile, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!profile) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(profile.role)} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster theme="dark" position="top-right" richColors />
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/menu/:qrToken" element={<QrCustomerMenuPage />} />
            <Route
              path="/change-password"
              element={
                <ProtectedRoute>
                  <ChangePasswordPage />
                </ProtectedRoute>
              }
            />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/superadmin" element={<ProtectedRoute allowedRoles={['superadmin']}><SuperadminPage /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['business_admin']}><DashboardPage /></ProtectedRoute>} />
              <Route path="/pos" element={<ProtectedRoute allowedRoles={['business_admin', 'cashier']}><PosPage /></ProtectedRoute>} />
              <Route path="/tables" element={<ProtectedRoute allowedRoles={['business_admin', 'cashier', 'waiter']}><TablesPage /></ProtectedRoute>} />
              <Route path="/orders" element={<ProtectedRoute allowedRoles={['business_admin', 'cashier', 'waiter']}><OrdersPage /></ProtectedRoute>} />
              <Route path="/kitchen" element={<ProtectedRoute allowedRoles={['business_admin', 'kitchen']}><KitchenPage /></ProtectedRoute>} />
              <Route path="/cash" element={<ProtectedRoute allowedRoles={['business_admin', 'cashier']}><CashPage /></ProtectedRoute>} />
              <Route path="/products" element={<ProtectedRoute allowedRoles={['business_admin']}><ProductsPage /></ProtectedRoute>} />
              <Route path="/recipes" element={<ProtectedRoute allowedRoles={['business_admin']}><RecipesPage /></ProtectedRoute>} />
              <Route path="/inventory" element={<ProtectedRoute allowedRoles={['business_admin', 'kitchen']}><InventoryPage /></ProtectedRoute>} />
              <Route path="/purchases" element={<ProtectedRoute allowedRoles={['business_admin']}><PurchasesPage /></ProtectedRoute>} />
              <Route path="/expenses" element={<ProtectedRoute allowedRoles={['business_admin']}><ExpensesPage /></ProtectedRoute>} />
              <Route path="/finance" element={<ProtectedRoute allowedRoles={['business_admin']}><FinancePage /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute allowedRoles={['business_admin']}><ReportsPage /></ProtectedRoute>} />
              <Route path="/employees" element={<ProtectedRoute allowedRoles={['business_admin']}><EmployeesPage /></ProtectedRoute>} />
              <Route path="/audit" element={<ProtectedRoute allowedRoles={['business_admin', 'superadmin']}><AuditPage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute allowedRoles={['business_admin']}><SettingsPage /></ProtectedRoute>} />
            </Route>

            <Route path="/" element={<HomeRedirect />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
