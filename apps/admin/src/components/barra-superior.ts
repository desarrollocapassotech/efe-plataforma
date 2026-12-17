import { createContext } from 'react';

/**
 * Lugar de la barra superior (desktop) donde cada pantalla pone su breadcrumb: PageHeader lo
 * dibuja ahí con un portal. Es null en móvil (la barra azul no tiene lugar) y fuera del Layout.
 */
export const DestinoMigasContext = createContext<HTMLElement | null>(null);
