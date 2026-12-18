import type { ReactNode } from 'react';
import { Cargando, ErrorCarga } from '@/components/Estados';
import { useAccesoAnalizador } from '../hooks';
import { AvisoPremium } from './Avisos';

/** Muestra el contenido solo si el plan incluye el analizador; si no, el aviso de Premium. */
export function ConAnalizador({ children }: { children: ReactNode }) {
  const { acceso, reintentar } = useAccesoAnalizador();
  if (acceso === 'cargando') return <Cargando texto="Cargando…" forma="tarjetas" filas={3} />;
  if (acceso === 'error') {
    return <ErrorCarga mensaje="No pudimos cargar tu plan." onReintentar={reintentar} />;
  }
  if (acceso === 'no') return <AvisoPremium />;
  return <>{children}</>;
}
