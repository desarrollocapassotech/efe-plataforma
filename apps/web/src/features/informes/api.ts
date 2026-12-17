import type { CategoriaInforme, Informe, InformeResumido, Pagina } from '@efe/shared/schemas';
import { api } from '@/lib/api';

export const listarInformes = (categoria: CategoriaInforme | null, cursor?: string | null) => {
  const sp = new URLSearchParams({ limit: '20' });
  if (categoria) sp.set('categoria', categoria);
  if (cursor) sp.set('cursor', cursor);
  return api<Pagina<InformeResumido>>(`/informes?${sp.toString()}`);
};

export const obtenerInforme = (slug: string) =>
  api<Informe>(`/informes/${encodeURIComponent(slug)}`);
