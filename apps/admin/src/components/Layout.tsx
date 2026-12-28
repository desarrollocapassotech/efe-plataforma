import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { DestinoMigasContext } from '@/components/barra-superior';
import { useAuthStore } from '@/stores/authStore';
import { Sidebar } from '@/components/Sidebar';
import { UserMenu } from '@/components/UserMenu';
import { useDataStore } from '@/stores/dataStore';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Button } from '@/components/ui/button';
import { useArribaAlCambiarDePagina } from '@/hooks/useArribaAlCambiarDePagina';

export const Layout = () => {
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const isDataLoading = useDataStore((state) => state.isLoading);
  const errorAsesoramiento = useDataStore((state) => state.errorAsesoramiento);
  const recargar = useDataStore((state) => state.recargarAsesoramiento);
  // Donde PageHeader pone el breadcrumb de cada pantalla (barra superior, desktop).
  const [destinoMigas, setDestinoMigas] = useState<HTMLElement | null>(null);
  // Cada pantalla nueva abre con el scroll de <main> arriba de todo.
  const [contenido, setContenido] = useState<HTMLElement | null>(null);
  useArribaAlCambiarDePagina(contenido);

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
        {/* Barra superior (desktop): breadcrumb de la pantalla, usuario y cerrar sesión */}
        <header className="hidden h-14 shrink-0 items-center justify-between gap-6 border-b border-border bg-card px-6 lg:flex">
          <div ref={setDestinoMigas} className="min-w-0 flex-1" />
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
        <main ref={setContenido} className="relative flex-1 overflow-y-auto">
          <DestinoMigasContext.Provider value={destinoMigas}>
            <Outlet />
          </DestinoMigasContext.Provider>
        </main>
      </div>
      {isDataLoading ? <LoadingOverlay /> : null}
    </div>
  );
};
