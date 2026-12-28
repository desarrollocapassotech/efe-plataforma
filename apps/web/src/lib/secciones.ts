/**
 * Secciones que por ahora no se muestran en producción: Informes y Obligaciones negociables.
 *
 * Se ven en desarrollo (`pnpm dev`, tests) y en el build de QA (`VITE_ENTORNO=qa`, rama
 * develop). Cualquier otro build, el de producción incluido, las esconde: si la variable
 * falta, quedan ocultas. Ocultas = sin opción en "Más" y sin rutas (por URL se ve "No
 * encontramos esta página"). Ver docs/QA.md.
 */
export const ES_QA = import.meta.env.VITE_ENTORNO === 'qa';

export const MOSTRAR_INVERSIONES = import.meta.env.DEV || ES_QA;
