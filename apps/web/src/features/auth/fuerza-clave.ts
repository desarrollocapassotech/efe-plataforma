/** Qué tan fuerte es una contraseña, de 0 (vacía) a 4 (excelente). Solo orienta al usuario. */
export type Fuerza = 0 | 1 | 2 | 3 | 4;

export function fuerzaClave(clave: string): Fuerza {
  if (!clave) return 0;
  if (clave.length < 8) return 1;
  let puntos = 1;
  if (clave.length >= 12) puntos++;
  if (/[a-z]/.test(clave) && /[A-Z]/.test(clave)) puntos++;
  if (/\d/.test(clave)) puntos++;
  if (/[^A-Za-z0-9]/.test(clave)) puntos++;
  return Math.min(puntos, 4) as Fuerza;
}

export const NOMBRE_FUERZA: Record<Fuerza, string> = {
  0: '',
  1: 'Muy corta',
  2: 'Aceptable',
  3: 'Buena',
  4: '¡Excelente!',
};
