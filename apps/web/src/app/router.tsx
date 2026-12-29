import type { ComponentType } from 'react';
import { createBrowserRouter, Link, type RouteObject } from 'react-router-dom';
import { PantallaCarga, PantallaError } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { MOSTRAR_INVERSIONES } from '@/lib/secciones';
import { RequiereSesion, SoloPublico } from './guards';
import { ErrorDeRuta } from './ErrorDeRuta';
import { AppLayout } from './layout/AppLayout';
import { Raiz } from './Raiz';

function NoEncontrado() {
  return (
    <PantallaError
      titulo="No encontramos esta página"
      mensaje="Puede que el link esté mal o que la página ya no exista."
      acciones={
        <Button asChild>
          <Link to="/">Ir al inicio</Link>
        </Button>
      }
    />
  );
}

/**
 * Cada pantalla se carga aparte (code splitting): el primer ingreso baja solo el shell y la
 * pantalla que se abre. El router espera a tener el módulo antes de mostrarla (sin
 * parpadeos) y, mientras tanto, se ve la pantalla de carga.
 */
const cargadores = {
  login: () => import('@/features/auth/pages/LoginPage'),
  registro: () => import('@/features/auth/pages/RegistroPage'),
  recuperar: () => import('@/features/auth/pages/RecuperarPage'),
  onboarding: () => import('@/features/onboarding/pages/OnboardingPage'),
  inicio: () => import('@/features/dashboard/pages/InicioPage'),
  movimientos: () => import('@/features/movimientos/pages/MovimientosPage'),
  tarjetas: () => import('@/features/tarjetas/pages/TarjetasPage'),
  comprometido: () => import('@/features/tarjetas/pages/ComprometidoPage'),
  resumen: () => import('@/features/tarjetas/pages/ResumenPage'),
  objetivos: () => import('@/features/objetivos/pages/ObjetivosPage'),
  objetivo: () => import('@/features/objetivos/pages/ObjetivoPage'),
  mas: () => import('@/features/perfil/pages/MasPage'),
  categorias: () => import('@/features/categorias/pages/CategoriasPage'),
  recurrentes: () => import('@/features/recurrencias/pages/RecurrentesPage'),
  perfil: () => import('@/features/perfil/pages/PerfilPage'),
  indicadores: () => import('@/features/indicadores/pages/IndicadoresPage'),
  informes: () => import('@/features/informes/pages/InformesPage'),
  informe: () => import('@/features/informes/pages/InformePage'),
  ons: () => import('@/features/obligaciones/pages/ObligacionesPage'),
  on: () => import('@/features/obligaciones/pages/ObligacionPage'),
  compararOns: () => import('@/features/obligaciones/pages/CompararPage'),
  calendarioOns: () => import('@/features/obligaciones/pages/CalendarioPage'),
  curvaOns: () => import('@/features/obligaciones/pages/CurvaPage'),
  legal: () => import('@/features/legal/pages/LegalPage'),
};

/** Ruta perezosa: toma el componente exportado con ese nombre del módulo. */
function pagina<M extends Record<string, unknown>>(
  cargar: () => Promise<M>,
  nombre: keyof M & string,
  props?: Record<string, unknown>,
): Pick<RouteObject, 'lazy'> {
  return {
    lazy: async () => {
      const Componente = (await cargar())[nombre] as ComponentType<Record<string, unknown>>;
      return props ? { element: <Componente {...props} /> } : { Component: Componente };
    },
  };
}

/**
 * Después del primer render, baja en segundo plano las pantallas más usadas: así la
 * navegación entre secciones es instantánea sin engordar la carga inicial.
 */
export function precargarPantallas(): void {
  const precargar = () => {
    for (const cargar of [
      cargadores.movimientos,
      cargadores.tarjetas,
      cargadores.objetivos,
      cargadores.mas,
      cargadores.inicio,
    ]) {
      void cargar().catch(() => undefined);
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(precargar, { timeout: 4000 });
  else setTimeout(precargar, 2500);
}

/**
 * Informes y ONs: solo en desarrollo y QA (ver lib/secciones.ts). En producción no existen
 * las rutas, así que por URL tampoco se abren.
 */
const rutasInversiones: RouteObject[] = MOSTRAR_INVERSIONES
  ? [
      { path: '/mas/informes', ...pagina(cargadores.informes, 'InformesPage') },
      { path: '/mas/informes/:slug', ...pagina(cargadores.informe, 'InformePage') },
      { path: '/mas/ons', ...pagina(cargadores.ons, 'ObligacionesPage') },
      { path: '/mas/ons/comparar', ...pagina(cargadores.compararOns, 'CompararPage') },
      { path: '/mas/ons/calendario', ...pagina(cargadores.calendarioOns, 'CalendarioPage') },
      { path: '/mas/ons/curva', ...pagina(cargadores.curvaOns, 'CurvaPage') },
      { path: '/mas/ons/:ticker', ...pagina(cargadores.on, 'ObligacionPage') },
    ]
  : [];

export const router = createBrowserRouter([
  {
    // Vuelve el scroll arriba al cambiar de página (ver Raiz).
    Component: Raiz,
    // Mientras se resuelve el módulo de la primera pantalla.
    HydrateFallback: PantallaCarga,
    // Cualquier error de una pantalla (incluido un archivo de una versión anterior).
    errorElement: <ErrorDeRuta />,
    children: [
      {
        element: <SoloPublico />,
        children: [
          { path: '/login', ...pagina(cargadores.login, 'LoginPage') },
          { path: '/registro', ...pagina(cargadores.registro, 'RegistroPage') },
          { path: '/recuperar', ...pagina(cargadores.recuperar, 'RecuperarPage') },
        ],
      },
      {
        element: <RequiereSesion />,
        children: [
          { path: '/onboarding', ...pagina(cargadores.onboarding, 'OnboardingPage') },
          {
            element: <AppLayout />,
            children: [
              { path: '/', ...pagina(cargadores.inicio, 'InicioPage') },
              { path: '/movimientos', ...pagina(cargadores.movimientos, 'MovimientosPage') },
              { path: '/tarjetas', ...pagina(cargadores.tarjetas, 'TarjetasPage') },
              {
                path: '/tarjetas/comprometido',
                ...pagina(cargadores.comprometido, 'ComprometidoPage'),
              },
              { path: '/tarjetas/:id', ...pagina(cargadores.resumen, 'ResumenPage') },
              { path: '/objetivos', ...pagina(cargadores.objetivos, 'ObjetivosPage') },
              { path: '/objetivos/:id', ...pagina(cargadores.objetivo, 'ObjetivoPage') },
              { path: '/mas', ...pagina(cargadores.mas, 'MasPage') },
              { path: '/mas/categorias', ...pagina(cargadores.categorias, 'CategoriasPage') },
              { path: '/mas/recurrentes', ...pagina(cargadores.recurrentes, 'RecurrentesPage') },
              { path: '/mas/perfil', ...pagina(cargadores.perfil, 'PerfilPage') },
              ...rutasInversiones,
            ],
          },
        ],
      },
      // Pública y privada a la vez: con sesión se ve dentro de la app (ver IndicadoresPage).
      { path: '/indicadores', ...pagina(cargadores.indicadores, 'IndicadoresPage') },
      // Públicas: se abren desde el registro, sin sesión.
      {
        path: '/terminos',
        ...pagina(cargadores.legal, 'LegalPage', { documento: 'terminos' }),
      },
      {
        path: '/privacidad',
        ...pagina(cargadores.legal, 'LegalPage', { documento: 'privacidad' }),
      },
      { path: '*', element: <NoEncontrado /> },
    ],
  },
]);
