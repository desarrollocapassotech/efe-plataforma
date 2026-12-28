import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Users,
  MessageCircle,
  FileText,
  Menu,
  ChevronDown,
  Library,
  Receipt,
  Building2,
  Package,
  Smartphone,
  Landmark,
  Building,
} from 'lucide-react';
import { SuscripcionIcon } from '@/components/icons/SuscripcionIcon';
import { useDataStore } from '@/stores/dataStore';
import { useShowPreviewModules } from '@/stores/previewStore';
import { UserMenu } from '@/components/UserMenu';
import { useState, useEffect, useRef, type ComponentType } from 'react';

type ItemMenu = {
  name: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  /** Módulo oculto (Mensajes, ver stores/previewStore.ts). */
  preview?: boolean;
};

/**
 * El menú va por grupos con título. Un grupo `desplegable` se muestra como un solo ítem que
 * abre sus subsecciones (para que el menú tenga menos cosas).
 */
const grupos: {
  titulo: string;
  desplegable?: boolean;
  icono?: ItemMenu['icon'];
  items: ItemMenu[];
}[] = [
  { titulo: 'Cartera', items: [{ name: 'Clientes', href: '/clients', icon: Users }] },
  {
    titulo: 'Facturación',
    items: [
      { name: 'Facturas', href: '/invoices', icon: Receipt },
      { name: 'Planes', href: '/plans', icon: SuscripcionIcon },
    ],
  },
  {
    titulo: 'Contenido',
    items: [
      { name: 'Informes', href: '/reports', icon: FileText },
      { name: 'ONs', href: '/bonds', icon: Landmark },
      { name: 'Mensajes', href: '/messages', icon: MessageCircle, preview: true },
    ],
  },
  {
    titulo: 'Catálogos',
    desplegable: true,
    icono: Library,
    items: [
      { name: 'Brokers', href: '/brokers', icon: Building2 },
      { name: 'Servicios', href: '/services', icon: Package },
      { name: 'Emisores', href: '/issuers', icon: Building },
    ],
  },
  {
    // Plataforma (app web, contra la API): usuarios, comentarios y lo que se sume, con submenú propio.
    titulo: 'App',
    items: [{ name: 'Plataforma', href: '/platform', icon: Smartphone }],
  },
];

/** Al sacar el mouse, el menú espera un poco antes de cerrarse para que no parpadee. */
const DEMORA_CIERRE_MS = 250;

const BrandLockup = ({
  compact = false,
  iconOnly = false,
}: {
  compact?: boolean;
  iconOnly?: boolean;
}) => (
  <div className={`flex items-center gap-3 ${iconOnly ? 'justify-center' : ''}`}>
    <img
      src="/logo-white.png"
      alt="EFE Capital"
      className={`shrink-0 ${compact ? 'h-8 w-8' : 'h-10 w-10'}`}
    />
    {!iconOnly && (
      <span className="whitespace-nowrap font-display text-sm font-semibold tracking-[0.18em] text-white">
        EFE CAPITAL
      </span>
    )}
  </div>
);

const CountBadge = ({ value }: { value: number | string }) => (
  <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center bg-gold-light px-1.5 text-[11px] font-semibold text-gold-foreground">
    {value}
  </span>
);

export const Sidebar = () => {
  const location = useLocation();
  const { messages } = useDataStore();
  const showPreviewModules = useShowPreviewModules();
  const gruposVisibles = grupos
    .map((g) => ({ ...g, items: g.items.filter((item) => !item.preview || showPreviewModules) }))
    .filter((g) => g.items.length > 0);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // Desktop: el menú queda contraído (solo íconos) y se abre encima del contenido al apoyar
  // el mouse, sin empujarlo. En el celular es el panel deslizable de siempre.
  const [expandido, setExpandido] = useState(false);
  const cierre = useRef<number | undefined>(undefined);
  const abrirMenu = () => {
    window.clearTimeout(cierre.current);
    setExpandido(true);
  };
  const cerrarMenu = () => {
    window.clearTimeout(cierre.current);
    cierre.current = window.setTimeout(() => setExpandido(false), DEMORA_CIERRE_MS);
  };
  useEffect(() => () => window.clearTimeout(cierre.current), []);

  const isActive = (path: string) => location.pathname.startsWith(path);
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const grupoAbierto = (g: (typeof grupos)[number]) =>
    abiertos[g.titulo] ?? g.items.some((i) => isActive(i.href));

  /** Textos que se desvanecen al contraer (solo desktop). */
  const texto = `whitespace-nowrap transition-opacity duration-200 ${expandido ? 'lg:opacity-100 lg:delay-75' : 'lg:opacity-0'}`;

  const newMessagesCount = messages.filter((m) => !m.isFromAdvisor && !m.read).length;
  const displayNewMessagesCount = newMessagesCount > 99 ? '99+' : newMessagesCount;
  const hasNewMessages = showPreviewModules && newMessagesCount > 0;

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  const claseItem = (active: boolean, sub = false) => `
    relative flex items-center gap-3 py-2.5 text-sm font-medium transition-colors
    ${sub ? 'pl-6 lg:pl-6' : 'px-6'} pr-6
    ${active ? 'bg-sidebar-accent text-white' : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-white'}
  `;

  const renderItem = (item: ItemMenu, sub = false) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    const showBadge = item.name === 'Mensajes' && hasNewMessages;
    return (
      <NavLink
        key={item.name}
        to={item.href}
        title={expandido ? undefined : item.name}
        className={claseItem(active, sub)}
        onClick={() => setIsSidebarOpen(false)}
      >
        {active && <span className="absolute inset-y-0 left-0 w-[3px] bg-gold-light" />}
        <span
          className={`relative shrink-0 ${sub && expandido ? 'lg:translate-x-3' : ''} transition-transform duration-300`}
        >
          <Icon className={`h-4 w-4 ${active ? 'text-gold-light' : ''}`} />
          {showBadge && (
            <span className="absolute -right-1.5 -top-1.5 hidden h-2 w-2 bg-gold-light lg:block" />
          )}
        </span>
        <span className={`${texto} ${sub ? 'lg:translate-x-3' : ''}`}>{item.name}</span>
        {item.preview && !showBadge && (
          <span
            className={`ml-auto border border-sidebar-foreground/30 px-1.5 py-px text-[9px] font-semibold uppercase tracking-wider text-sidebar-foreground/60 ${texto}`}
          >
            Beta
          </span>
        )}
        {showBadge && (
          <span className={`ml-auto ${texto}`}>
            <CountBadge value={displayNewMessagesCount} />
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <>
      {/* === NAVBAR MÓVIL === */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-sidebar">
        <div className="flex h-14 items-center justify-between px-3">
          <button
            onClick={() => setIsSidebarOpen((open) => !open)}
            className="p-2 text-white hover:bg-sidebar-accent"
            aria-label="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/clients" onClick={() => setIsSidebarOpen(false)}>
            <BrandLockup compact />
          </Link>

          <div className="flex items-center gap-1">
            {showPreviewModules && (
              <Link
                to="/messages"
                className="relative p-2 text-white hover:bg-sidebar-accent"
                onClick={() => setIsSidebarOpen(false)}
                aria-label="Mensajes"
              >
                <MessageCircle className="h-5 w-5" />
                {hasNewMessages && (
                  <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[1rem] items-center justify-center bg-gold-light px-1 text-[10px] font-semibold text-gold-foreground">
                    {displayNewMessagesCount}
                  </span>
                )}
              </Link>
            )}
            <UserMenu variant="dark" />
          </div>
        </div>
        <div className="brand-bar h-[2px]" />
      </header>

      {/* === SIDEBAR: deslizable en el celular; en desktop ocupa 4rem y se abre encima al pasar el mouse === */}
      <aside
        className={`
          fixed lg:relative left-0 bottom-0 z-40 shrink-0 overflow-hidden lg:overflow-visible
          w-64 lg:w-16 text-sidebar-foreground
          transform transition-transform duration-200 ease-out
          ${isSidebarOpen ? 'translate-x-0 top-[58px]' : '-translate-x-full top-0'}
          lg:translate-x-0 lg:top-0
        `}
      >
        <div
          onMouseEnter={abrirMenu}
          onMouseLeave={cerrarMenu}
          onFocus={abrirMenu}
          onBlur={cerrarMenu}
          className={`
            flex h-full w-64 flex-col overflow-hidden bg-sidebar
            lg:absolute lg:inset-y-0 lg:left-0 lg:z-50
            lg:transition-[width,box-shadow] lg:duration-300 lg:ease-[cubic-bezier(0.22,1,0.36,1)]
            ${expandido ? 'lg:w-64 lg:shadow-2xl' : 'lg:w-16'}
          `}
        >
          {/* Marca (solo desktop) */}
          <div className="hidden lg:block">
            <Link to="/clients" className="block px-3 py-6" title="EFE Capital">
              <div className="flex items-center gap-3">
                <img src="/logo-white.png" alt="EFE Capital" className="h-10 w-10 shrink-0" />
                <span
                  className={`font-display text-sm font-semibold tracking-[0.18em] text-white ${texto}`}
                >
                  EFE CAPITAL
                </span>
              </div>
            </Link>
            <div className="brand-bar h-[2px]" />
          </div>

          {/* Navegación */}
          <nav className="sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden py-6">
            {gruposVisibles.map((grupo, i) => {
              if (grupo.desplegable) {
                const Icono = grupo.icono ?? Library;
                const abierto = grupoAbierto(grupo);
                const algunoActivo = grupo.items.some((it) => isActive(it.href));
                return (
                  <div key={grupo.titulo} className={i > 0 ? 'mt-5' : ''}>
                    <button
                      type="button"
                      onClick={() => setAbiertos((p) => ({ ...p, [grupo.titulo]: !abierto }))}
                      aria-expanded={abierto}
                      title={expandido ? undefined : grupo.titulo}
                      className={`${claseItem(false)} w-full ${algunoActivo && !abierto ? 'text-white' : ''}`}
                    >
                      <Icono
                        className={`h-4 w-4 shrink-0 ${algunoActivo ? 'text-gold-light' : ''}`}
                      />
                      <span className={texto}>{grupo.titulo}</span>
                      <ChevronDown
                        className={`ml-auto h-4 w-4 shrink-0 transition-[transform,opacity] duration-200 ${abierto ? 'rotate-180' : ''} ${expandido ? 'lg:opacity-100' : 'lg:opacity-0'}`}
                      />
                    </button>
                    <div
                      className={`grid transition-[grid-template-rows] duration-300 ease-out ${abierto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                    >
                      <div className="overflow-hidden">
                        {grupo.items.map((it) => renderItem(it, true))}
                      </div>
                    </div>
                  </div>
                );
              }
              return (
                <div key={grupo.titulo} className={i > 0 ? 'mt-5' : ''}>
                  <div className="relative h-6">
                    <p
                      className={`absolute inset-x-0 px-6 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/50 ${texto}`}
                    >
                      {grupo.titulo}
                    </p>
                    <div
                      className={`absolute inset-x-4 top-2 hidden border-t border-sidebar-border transition-opacity duration-200 lg:block ${expandido ? 'opacity-0' : 'opacity-100'}`}
                    />
                  </div>
                  {grupo.items.map((it) => renderItem(it))}
                </div>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Overlay oscuro (solo móvil) */}
      {isSidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 top-[58px] z-30 bg-black/50"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </>
  );
};
