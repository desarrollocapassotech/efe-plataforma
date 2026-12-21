import { Fragment, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Ayuda } from '@/components/Ayuda';
import { DestinoMigasContext } from '@/components/barra-superior';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

export type Crumb = { label: string; to?: string };

/** Breadcrumb en letra normal: los niveles anteriores son links, el último es la pantalla actual. */
const Migas = ({ breadcrumbs, ayuda }: { breadcrumbs: Crumb[]; ayuda?: ReactNode }) => (
  <div className="flex min-w-0 items-center gap-1">
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap gap-1.5 text-sm sm:gap-2">
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              <BreadcrumbItem className="min-w-0">
                {isLast || !crumb.to ? (
                  <BreadcrumbPage className="truncate font-medium text-foreground">
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild className="truncate hover:text-primary">
                    <Link to={crumb.to}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!isLast && <BreadcrumbSeparator />}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
    {ayuda && <Ayuda etiqueta="Para qué sirve esta pantalla">{ayuda}</Ayuda>}
  </div>
);

/**
 * Encabezado estándar de página. Sin título grande: el breadcrumb va en la barra superior
 * (desktop, con un portal al lugar que deja el Layout) y en móvil arriba del contenido.
 * El título queda como h1 solo para lectores de pantalla. Debajo, descripción y acciones.
 */
export const PageHeader = ({
  breadcrumbs,
  title,
  description,
  actions,
  ayuda,
}: {
  breadcrumbs: Crumb[];
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Explicación de la pantalla: va en el "?" al lado del breadcrumb. */
  ayuda?: ReactNode;
}) => {
  const destino = useContext(DestinoMigasContext);
  const conFila = Boolean(description || actions);

  return (
    <div className={`space-y-3 ${conFila ? '' : 'lg:hidden'}`}>
      {destino && createPortal(<Migas breadcrumbs={breadcrumbs} ayuda={ayuda} />, destino)}
      <h1 className="sr-only">{title}</h1>
      <div className="lg:hidden">
        <Migas breadcrumbs={breadcrumbs} ayuda={ayuda} />
      </div>
      {conFila && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">{actions}</div>
          )}
        </div>
      )}
    </div>
  );
};
