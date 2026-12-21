import { ArrowRight, FileText, Receipt, Smartphone, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_PANTALLA } from '@/lib/ayudas';

/** Accesos grandes a lo que más se usa. */
const ACCESOS: { titulo: string; texto: string; ruta: string; icono: LucideIcon }[] = [
  {
    titulo: 'Facturar',
    texto: 'Suscripciones y comisiones del mes',
    ruta: '/invoices/monthly',
    icono: Receipt,
  },
  {
    titulo: 'Crear informe',
    texto: 'Escribir un informe para la web',
    ruta: '/reports/new',
    icono: FileText,
  },
  {
    titulo: 'Plataforma',
    texto: 'Usuarios y comentarios de la app',
    ruta: '/platform',
    icono: Smartphone,
  },
];

/**
 * Dashboard (17/12/2026): por ahora solo los accesos grandes. La versión
 * anterior (recordatorio de facturación, suscripciones, comisiones, servicios, cartera y
 * pendientes) está en el historial de git: `git show e329335:apps/admin/src/pages/Index.tsx`.
 */
const Index = () => (
  <div className="flex-1 p-3 pt-16 sm:p-6 lg:pt-6">
    <div className="space-y-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.dashboard}
        breadcrumbs={[{ label: 'Dashboard' }]}
        title="Dashboard"
      />

      <div className="grid gap-px border border-border bg-border sm:grid-cols-3">
        {ACCESOS.map(({ titulo, texto, ruta, icono: Icono }) => (
          <Link
            key={ruta}
            to={ruta}
            className="group flex flex-col gap-6 bg-card p-6 transition-colors hover:bg-secondary sm:p-8"
          >
            <span className="flex h-12 w-12 items-center justify-center bg-primary text-primary-foreground">
              <Icono className="h-6 w-6" />
            </span>
            <span className="space-y-1">
              <span className="flex items-center justify-between gap-2 font-display text-xl font-semibold text-foreground">
                {titulo}
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-colors group-hover:text-primary" />
              </span>
              <span className="block text-sm text-muted-foreground">{texto}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  </div>
);

export default Index;
