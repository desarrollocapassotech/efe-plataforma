import { MessageSquareText, UserRound } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

/** Secciones de la app web (Postgres, vía la API). Se suman acá las que vengan. */
const SECCIONES = [
  { nombre: 'Usuarios', ruta: '/platform/users', icono: UserRound },
  { nombre: 'Comentarios', ruta: '/platform/comments', icono: MessageSquareText },
];

/**
 * Sección "Plataforma": todo lo de la app web de EFE junto, con un submenú propio.
 * Desktop: submenú lateral a la izquierda del contenido. Móvil: pestañas arriba.
 */
export const PlataformaLayout = () => (
  <div className="flex-1 pt-14 lg:flex lg:min-h-full lg:pt-0">
    <nav
      aria-label="Plataforma"
      className="flex overflow-x-auto border-b border-border bg-card lg:w-52 lg:shrink-0 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:py-6"
    >
      <p className="eyebrow hidden px-5 pb-3 lg:block">Plataforma</p>
      {SECCIONES.map(({ nombre, ruta, icono: Icono }) => (
        <NavLink
          key={ruta}
          to={ruta}
          className={({ isActive }) =>
            `flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors lg:border-b-0 lg:border-l-2 lg:px-5 lg:py-2.5 ${
              isActive
                ? 'border-gold bg-secondary text-foreground'
                : 'border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
            }`
          }
        >
          <Icono className="h-4 w-4" />
          {nombre}
        </NavLink>
      ))}
    </nav>
    <div className="min-w-0 flex-1">
      <Outlet />
    </div>
  </div>
);
