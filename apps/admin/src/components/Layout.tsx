import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { Sidebar } from '@/components/Sidebar';
import { UserMenu } from '@/components/UserMenu';
import { useDataStore } from '@/stores/dataStore';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Button } from '@/components/ui/button';

export const Layout = () => {
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const isDataLoading = useDataStore((state) => state.isLoading);
  const errorAsesoramiento = useDataStore((state) => state.errorAsesoramiento);
  const recargar = useDataStore((state) => state.recargarAsesoramiento);

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <span className="text-muted-foreground">Verificando sesión...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    // overflow-hidden + main relative: los elementos absolutos del contenido (ej. el <select> nativo oculto
    // que Radix agrega dentro de un <form>) quedan recortados por el scroll de <main> y no agrandan la
    // página, que si no se desplaza entera y deja un hueco abajo.
    <div className="relative flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior (desktop): usuario y cerrar sesión */}
        <header className="hidden h-14 shrink-0 items-center justify-end border-b border-border bg-card px-6 lg:flex">
          <UserMenu />
        </header>
        {errorAsesoramiento ? (
          // Sin esto, si la API falla el admin mostraría la lista de clientes vacía como si no hubiera ninguno
          <div
            role="alert"
            className="flex shrink-0 items-center justify-between gap-3 border-b border-destructive/30 bg-destructive/10 px-6 py-2 text-sm text-destructive"
          >
            <span>No se pudieron cargar los clientes: {errorAsesoramiento}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void recargar().catch(() => undefined)}
            >
              Reintentar
            </Button>
          </div>
        ) : null}
        <main className="relative flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      {isDataLoading ? <LoadingOverlay /> : null}
    </div>
  );
};
