/**
 * Mensajes todavía no se usa: queda oculto siempre (menú, ícono de la barra móvil, botones
 * "Chat", rutas `/messages*` y notificaciones push). Antes había un switch "En desarrollo"
 * para mostrarlo; se sacó. Para volver a habilitarlo, cambiar este valor.
 */
const MOSTRAR_MENSAJES = false;

/** Si se muestra el módulo de Mensajes. */
export const useShowPreviewModules = () => MOSTRAR_MENSAJES;
