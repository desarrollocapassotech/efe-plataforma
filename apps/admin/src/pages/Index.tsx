import { Construction } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';

/**
 * Dashboard en construcción: se está rehaciendo completo (17/12/2026). La versión anterior
 * (recordatorio de facturación, suscripciones, comisiones, servicios, cartera y pendientes)
 * está en el historial de git: `git show e329335:apps/admin/src/pages/Index.tsx`.
 */
const Index = () => (
  <div className="flex-1 p-3 pt-16 sm:p-6 lg:pt-6">
    <div className="space-y-6">
      <PageHeader breadcrumbs={[{ label: 'Dashboard' }]} title="Dashboard" />
      <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <Construction className="h-8 w-8 text-muted-foreground" />
        <p className="font-medium">Estamos rehaciendo el Dashboard</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Muy pronto vas a ver acá un resumen nuevo. Mientras tanto, usá el menú para ir a Clientes,
          Facturas y el resto de las secciones.
        </p>
      </Card>
    </div>
  </div>
);

export default Index;
