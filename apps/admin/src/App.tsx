import { useEffect } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AyudaGlobal } from '@/components/AyudaGlobal';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { Layout } from './components/Layout';
import { Clients } from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import { ClientForm } from './pages/ClientForm';
import { Messages } from './pages/Messages';
import ClientChat from './pages/ClientChat';
import { Informes } from './pages/Informes';
import { InformeEditor } from './pages/InformeEditor';
import { Obligaciones } from './pages/Obligaciones';
import { CurvaONs } from './pages/CurvaONs';
import { ObligacionEditor } from './pages/ObligacionEditor';
import { Emisores } from './pages/Emisores';
import { EmisorEditor } from './pages/EmisorEditor';
import NotFound from './pages/NotFound';
import { Invoices } from './pages/Invoices';
import { InvoiceForm } from './pages/InvoiceForm';
import { Brokers } from './pages/Brokers';
import { BrokerForm } from './pages/BrokerForm';
import { Plans } from './pages/Plans';
import { Services } from './pages/Services';
import { Billing } from './pages/Billing';
import { PlatformUsers } from './pages/PlatformUsers';
import { Comments } from './pages/Comments';
import { PlataformaLayout } from './components/plataforma/PlataformaLayout';
import { useAuthStore } from '@/stores/authStore';
import { useDataStore } from '@/stores/dataStore';
import { useNotificationSetup } from '@/hooks/useNotificationSetup';
import { useShowPreviewModules } from '@/stores/previewStore';

/** Mensajes: mientras esté oculto (previewStore), redirige a Clientes. */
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
        <AyudaGlobal />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Layout />}>
              {/* Sin Dashboard: el admin abre directo en Clientes. */}
              <Route index element={<Navigate to="/clients" replace />} />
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
              <Route path="platform" element={<PlataformaLayout />}>
                <Route index element={<Navigate to="users" replace />} />
                <Route path="users" element={<PlatformUsers />} />
                <Route path="comments" element={<Comments />} />
              </Route>
              <Route path="platform-users" element={<Navigate to="/platform/users" replace />} />
              <Route path="comments" element={<Navigate to="/platform/comments" replace />} />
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
              {/* Informes para la web (Etapa 2). La pantalla vieja de documentos para clientes
                  de asesoramiento (Reports.tsx, ReportsHistory.tsx) queda sin ruta por ahora. */}
              <Route path="reports" element={<Informes />} />
              <Route path="reports/new" element={<InformeEditor />} />
              <Route path="reports/:id/edit" element={<InformeEditor />} />
              <Route path="reports/history" element={<Navigate to="/reports" replace />} />
              {/* Renta fija: analizador de obligaciones negociables (Etapa 3). */}
              <Route path="bonds" element={<Obligaciones />} />
              <Route path="bonds/new" element={<ObligacionEditor />} />
              <Route path="bonds/curve" element={<CurvaONs />} />
              <Route path="bonds/:id/edit" element={<ObligacionEditor />} />
              <Route path="issuers" element={<Emisores />} />
              <Route path="issuers/new" element={<EmisorEditor />} />
              <Route path="issuers/:id/edit" element={<EmisorEditor />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
