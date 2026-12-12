import type { Periodo } from '@efe/shared/fechas';
import type { MensajePush } from '../../common/push/enviador-push';

/** "diciembre" (en UTC: el período no tiene hora). */
export const nombreDelMes = (periodo: Periodo) =>
  new Intl.DateTimeFormat('es-AR', { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${periodo}-01T00:00:00Z`),
  );

/** Textos de los recordatorios (ARCHITECTURE §8). Siempre de "vos". */
export const textos = {
  gastos: (): MensajePush => ({
    titulo: '¿Cargaste tus gastos de hoy?',
    cuerpo: 'Anotalos ahora, que en un minuto lo tenés al día.',
    url: '/movimientos',
    etiqueta: 'recordatorio-gastos',
  }),
  ingresos: (periodo: Periodo): MensajePush => ({
    titulo: `Cargá tus ingresos de ${nombreDelMes(periodo)}`,
    cuerpo: 'Así sabés cuánto te queda este mes y cuánto te toca para tus objetivos.',
    url: '/movimientos',
    etiqueta: 'recordatorio-ingresos',
  }),
  objetivos: (periodo: Periodo, cantidad: number): MensajePush => ({
    titulo: `Tus objetivos de ${nombreDelMes(periodo)}`,
    cuerpo: `Arrancó ${nombreDelMes(periodo)} y tenés ${
      cantidad === 1 ? '1 objetivo' : `${cantidad} objetivos`
    } en marcha. Mirá cuánto te toca aportar este mes.`,
    url: '/objetivos',
    etiqueta: 'recordatorio-objetivos',
  }),
};
