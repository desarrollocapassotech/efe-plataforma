import type { AccesoInforme, GuardarInforme, InformeAdmin } from '@efe/shared/schemas';
import { apiEfe } from '@/lib/api-efe';

export { CATEGORIAS_INFORME, ETIQUETAS_CATEGORIA_INFORME } from '@efe/shared/schemas';

export const ETIQUETAS_ACCESO: Record<AccesoInforme, string> = {
  TODOS: 'Todos los usuarios',
  PREMIUM: 'Solo Premium',
};

export const CLAVE_INFORMES = ['admin', 'informes'] as const;

export const informesApi = {
  listar: () => apiEfe<InformeAdmin[]>('/admin/informes'),
  obtener: (id: string) => apiEfe<InformeAdmin>(`/admin/informes/${id}`),
  crear: (datos: GuardarInforme) =>
    apiEfe<InformeAdmin>('/admin/informes', { method: 'POST', body: datos }),
  editar: (id: string, datos: GuardarInforme) =>
    apiEfe<InformeAdmin>(`/admin/informes/${id}`, { method: 'PUT', body: datos }),
  publicar: (id: string, publicado: boolean) =>
    apiEfe<InformeAdmin>(`/admin/informes/${id}/publicacion`, {
      method: 'PUT',
      body: { publicado },
    }),
  eliminar: (id: string) => apiEfe<void>(`/admin/informes/${id}`, { method: 'DELETE' }),
};

/**
 * Estructura del documento de la plataforma: qué está pasando, por qué, qué variables mirar,
 * qué consecuencias puede tener y cómo puede afectar a los distintos activos.
 */
export const ESTRUCTURA_SUGERIDA = [
  '## Qué está pasando',
  '',
  '',
  '## Por qué',
  '',
  '',
  '## Qué variables mirar',
  '',
  '- ',
  '',
  '## Qué consecuencias puede tener',
  '',
  '',
  '## Cómo puede afectar a tus inversiones',
  '',
  '| Activo | Impacto |',
  '| --- | --- |',
  '| Plazo fijo | |',
  '| Bonos | |',
  '| Acciones | |',
  '',
].join('\n');

/** Fecha corta "17/12/2026". */
export const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Fecha que se muestra en el listado: la de publicación, o la última edición si es borrador. */
export const fechaDeInforme = (i: InformeAdmin) => i.publicadoEn ?? i.actualizadoEn;
