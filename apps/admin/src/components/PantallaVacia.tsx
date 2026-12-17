import type { ComponentType, ReactNode } from 'react';
import { Card } from '@/components/ui/card';

/**
 * Pantalla sin ningún registro: solo este aviso centrado con su botón (sin filtros, tablas
 * vacías ni el botón de alta del encabezado). Ver "Pantallas de listado" en apps/admin/CLAUDE.md.
 */
export const PantallaVacia = ({
  icono: Icono,
  titulo,
  texto,
  accion,
}: {
  icono: ComponentType<{ className?: string }>;
  titulo: string;
  texto?: ReactNode;
  accion: ReactNode;
}) => (
  <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center">
    <Icono className="h-10 w-10 text-muted-foreground" />
    <div className="space-y-1">
      <p className="font-medium">{titulo}</p>
      {texto && <p className="max-w-md text-sm text-muted-foreground">{texto}</p>}
    </div>
    {accion}
  </Card>
);
