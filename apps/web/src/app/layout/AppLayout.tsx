import { LogOut, MessageSquareText } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/features/auth/auth-context';
import { ComentarioPanel } from '@/features/comentarios/ComentarioPanel';
import { CargaRapidaProvider } from '@/features/movimientos/components/CargaRapida';
import { sincronizarPush } from '@/lib/push';
import { cn } from '@/lib/utils';
import { NAVEGACION } from './navegacion';

/**
 * Layout de la zona privada (mobile-first, pensado para convertirse en app):
 * - Móvil: sin barra de logo (cada pantalla arranca con su título fijo arriba, ver Pagina)
 *   + barra de navegación inferior fija.
 * - Desktop (lg): sidebar azul a la izquierda con el logo y las secciones.
 * - Botón flotante "+" de carga rápida donde cargar es lo principal (CargaRapidaProvider).
 */
/** Con `children` se usa como marco de una página que no es hija del router privado. */
export function AppLayout({ children }: { children?: ReactNode } = {}) {
  const { logout } = useAuth();
  // Con el permiso ya dado, se vuelve a registrar el dispositivo (los tokens de FCM rotan).
  useEffect(() => void sincronizarPush(), []);
  const [comentando, setComentando] = useState(false);
  return (
    <CargaRapidaProvider>
      <div className="min-h-dvh lg:flex">
        {/* Sidebar desktop */}
        <aside className="hidden w-60 shrink-0 flex-col bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-dvh">
          <div className="px-5 pb-4 pt-6">
            <Logo fondo="oscuro" />
          </div>
          <div className="brand-bar mx-5 h-0.5" aria-hidden />
          <nav className="mt-4 flex flex-col gap-1 px-3" aria-label="Secciones">
            {NAVEGACION.map(({ ruta, etiqueta, icono: Icono }) => (
              <NavLink
                key={ruta}
                to={ruta}
                end={ruta === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-gold-light'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icono className={cn('h-4 w-4', isActive && 'text-gold-light')} />
                    {etiqueta}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Abajo: comentarios y salir. */}
          <div className="mt-auto flex flex-col gap-1 border-t border-sidebar-accent px-3 py-4">
            <button
              type="button"
              onClick={() => setComentando(true)}
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
            >
              <MessageSquareText className="h-4 w-4" />
              Dejar un comentario
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
            >
              <LogOut className="h-4 w-4" />
              Salir
            </button>
          </div>
        </aside>
        <ComentarioPanel abierto={comentando} onCerrar={() => setComentando(false)} />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Contenido: deja lugar a la barra inferior y al botón "+" (que no tape lo último). */}
          <main className="flex-1 pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-28">
            {children ?? <Outlet />}
          </main>

          {/* Barra de navegación inferior móvil */}
          <nav
            className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
            aria-label="Secciones"
          >
            <ul className="grid grid-cols-5">
              {NAVEGACION.map(({ ruta, etiqueta, icono: Icono }) => (
                <li key={ruta}>
                  <NavLink
                    to={ruta}
                    end={ruta === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                        isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icono className={cn('h-5 w-5', isActive && 'stroke-[2.5]')} />
                        {etiqueta}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </CargaRapidaProvider>
  );
}
