import { useEffect } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { Layout } from './components/Layout';
import { Clients } from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import { ClientForm } from './pages/ClientForm';
import { Messages } from './pages/Messages';
import ClientChat from './pages/ClientChat';
import { Reports } from './pages/Reports';
import ReportsHistory from './pages/ReportsHistory';
import NotFound from './pages/NotFound';
import { Invoices } from './pages/Invoices';
import { InvoiceForm } from './pages/InvoiceForm';
import { Brokers } from './pages/Brokers';
import { BrokerForm } from './pages/BrokerForm';
import { Plans } from './pages/Plans';
import { Services } from './pages/Services';
import { Billing } from './pages/Billing';
import Index from './pages/Index';
import { PlatformUsers } from './pages/PlatformUsers';
import { Metrics } from './pages/Metrics';
import { Indicators } from './pages/Indicators';
import { Audit } from './pages/Audit';
import { Comments } from './pages/Comments';
import { useAuthStore } from '@/stores/authStore';
import { useDataStore } from '@/stores/dataStore';
import { useNotificationSetup } from '@/hooks/useNotificationSetup';
import { useShowPreviewModules } from '@/stores/previewStore';

/** Dashboard, Mensajes e Informes: si los módulos en desarrollo están ocultos, redirige a Clientes. */
const PreviewRoute = ({ children }: { children: JSX.Element }) =>
  useShowPreviewModules() ? children : <Navigate to="/clients" replace />;

const queryClient = new QueryClient();

const App = () => {
  const initializeAuth = useAuthStore((state) => state.initializeAuth);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  // Configurar notificaciones push
  useNotificationSetup();

  useEffect(() => {
    const unsubscribe = initializeAuth();
    return () => {
      unsubscribe();
    };
  }, [initializeAuth]);

  useEffect(() => {
    const { startDataListeners, stopDataListeners } = useDataStore.getState();

    if (isAuthenticated) {
      startDataListeners();
      return () => {
        stopDataListeners();
      };
    }

    stopDataListeners();
    return undefined;
  }, [isAuthenticated]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Layout />}>
              {/* Dashboard: pantalla de inicio (estado de la facturación del mes) */}
              <Route index element={<Index />} />
              <Route path="clients" element={<Clients />} />
              <Route path="clients/:id" element={<ClientDetail />} />
              <Route path="clients/:id/edit" element={<ClientForm />} />
              <Route path="clients/new" element={<ClientForm />} />
              <Route path="brokers" element={<Brokers />} />
              <Route path="brokers/new" element={<BrokerForm />} />
              <Route path="brokers/:id/edit" element={<BrokerForm />} />
              <Route path="plans" element={<Plans />} />
              <Route path="services" element={<Services />} />
              <Route path="invoices" element={<Invoices />} />
              <Route path="platform-users" element={<PlatformUsers />} />
              <Route path="metrics" element={<Metrics />} />
              <Route path="indicators" element={<Indicators />} />
              <Route path="audit" element={<Audit />} />
              <Route path="comments" element={<Comments />} />
              <Route path="invoices/new" element={<InvoiceForm />} />
              <Route path="invoices/monthly" element={<Billing />} />
              <Route path="billing" element={<Navigate to="/invoices/monthly" replace />} />
              <Route
                path="messages"
                element={
                  <PreviewRoute>
                    <Messages />
                  </PreviewRoute>
                }
              />
              <Route
                path="messages/:id"
                element={
                  <PreviewRoute>
                    <ClientChat />
                  </PreviewRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <PreviewRoute>
                    <Reports />
                  </PreviewRoute>
                }
              />
              <Route
                path="reports/history"
                element={
                  <PreviewRoute>
                    <ReportsHistory />
                  </PreviewRoute>
                }
              />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
