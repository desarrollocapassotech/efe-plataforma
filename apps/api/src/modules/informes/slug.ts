/**
 * Slug del informe a partir del título: minúsculas, sin acentos, palabras unidas con guiones.
 * "¿Qué pasa con el dólar?" → "que-pasa-con-el-dolar". Se corta en 80 caracteres sin dejar
 * guiones colgados. Si el título no tiene letras ni números, queda "informe".
 */
export function armarSlug(titulo: string): string {
  const base = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return base || 'informe';
}

/** Si `slug` ya existe, prueba slug-2, slug-3… */
export function slugLibre(slug: string, existentes: ReadonlySet<string>): string {
  if (!existentes.has(slug)) return slug;
  for (let n = 2; ; n++) {
    const candidato = `${slug}-${n}`;
    if (!existentes.has(candidato)) return candidato;
  }
}
