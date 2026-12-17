const FORMATO = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Argentina/Buenos_Aires',
});

/** "17 de diciembre de 2026", en hora argentina (la API manda la fecha en UTC). */
export function fechaInforme(iso: string): string {
  return FORMATO.format(new Date(iso));
}
