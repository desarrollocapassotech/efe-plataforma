/**
 * Explicaciones cortas que aparecen donde se usa cada término (educación contextual, Etapa 3
 * módulo 3): la idea es entender lo que se está mirando sin salir de la pantalla.
 * Regla del doc: nunca decir que el precio no afecta el resultado. Si se mantiene hasta el
 * vencimiento y el emisor paga, los flujos son los del contrato; si se vende antes, el
 * resultado depende del precio de venta.
 */
export const TERMINOS = {
  on: {
    titulo: '¿Qué es una obligación negociable?',
    texto: [
      'Es un bono que emite una empresa para pedir plata prestada. Quien la compra le presta a la empresa y, a cambio, cobra intereses y le devuelven el capital en las fechas que fija el contrato.',
      'Se compran y venden en la bolsa, así que también tienen un precio de mercado que cambia todos los días.',
    ],
  },
  tir: {
    titulo: 'Cuánto rinde por año (TIR)',
    texto: [
      'Es el rendimiento anual que obtendrías si comprás al precio indicado, mantenés la ON hasta el final y la empresa paga todo en fecha.',
      'Supone además que los intereses que vas cobrando se reinvierten al mismo rendimiento. No incluye comisiones ni impuestos.',
      'Cuanto más barato comprás, más alta es la TIR, porque por lo mismo que vas a cobrar pagaste menos.',
    ],
  },
  duration: {
    titulo: 'Duration',
    texto: [
      'Es el plazo promedio, en años, en el que recuperás tu inversión, teniendo en cuenta cuándo llega cada pago.',
      'También sirve para medir cuánto se mueve el precio cuando cambian las tasas: con una duration de 3, si las tasas del mercado suben 1 punto, el precio baja cerca de 3%. Más duration, más sensible el precio.',
    ],
  },
  paridad: {
    titulo: 'Paridad',
    texto: [
      'Compara el precio de mercado con el valor técnico (lo que la ON "vale" según el contrato hoy).',
      'Una paridad de 100% quiere decir que cotiza a su valor técnico. Menos de 100% es que cotiza por debajo; más de 100%, por encima.',
    ],
  },
  valorTecnico: {
    titulo: 'Valor técnico',
    texto: [
      'Es el capital que todavía falta devolver más los intereses que se fueron acumulando desde el último pago. Es lo que la empresa debe hoy por cada 100 de valor nominal.',
    ],
  },
  valorNominal: {
    titulo: 'Valor nominal (VN)',
    texto: [
      'Es la cantidad de títulos que comprás. Los precios se publican cada 100 de valor nominal: si el precio es 98, comprar 1.000 VN cuesta 980.',
      'Si la ON ya devolvió parte del capital (amortizó), cada título vale menos que al principio, pero el precio se sigue publicando sobre los 100 originales.',
    ],
  },
  semaforo: {
    titulo: 'Semáforo del emisor',
    texto: [
      'Es la mirada de EFE sobre la calidad crediticia de la empresa: qué tan probable es que pague en fecha.',
      'Verde: calidad crediticia relativamente alta. Amarillo: calidad intermedia o mayor incertidumbre. Rojo: riesgo crediticio elevado.',
      'No es automático: se basa en calificaciones disponibles y en el análisis financiero de la empresa, y muestra cuándo se actualizó.',
    ],
  },
  amortizacion: {
    titulo: 'Amortización',
    texto: [
      'Es la devolución del capital. Algunas ONs lo devuelven todo al final (al vencimiento) y otras en varias cuotas a lo largo de su vida.',
    ],
  },
  cupon: {
    titulo: 'Cupones (intereses)',
    texto: [
      'Son los intereses que paga la ON. Se calculan con la tasa anual sobre el capital que todavía no se devolvió, en proporción al tiempo de cada período.',
      'Por ejemplo, una ON al 8% anual que paga cada seis meses y no amortizó nada paga cerca de 4 cada 100 de valor nominal en cada cupón.',
    ],
  },
  calificacion: {
    titulo: 'Calificación de riesgo',
    texto: [
      "Es una nota que le pone una calificadora (por ejemplo FIX o Moody's) a la ON, según qué tan probable es que la empresa pague.",
      'AAA es la mejor nota. Después siguen AA, A, BBB y así hacia abajo: cuanto más baja la nota, más riesgo de que no pague.',
      'Es una opinión de la calificadora, no una garantía. El semáforo de EFE es una mirada aparte.',
    ],
  },
  ley: {
    titulo: 'Ley aplicable',
    texto: [
      'Es la ley que rige el contrato si hay un conflicto. Las ONs bajo ley de Nueva York suelen dar más protección al inversor que las de ley argentina, aunque no eliminan el riesgo de la empresa.',
    ],
  },
  curva: {
    titulo: 'Curva de rendimientos',
    texto: [
      'Ubica cada ON según cuántos años faltan para que venza (eje horizontal) y cuánto rinde por año (eje vertical). Sirve para ver qué rendimiento ofrece cada plazo.',
      'Lo normal es que a más plazo se pida un poco más de rendimiento.',
      'Una ON muy arriba de las demás con un plazo parecido puede estar reflejando más riesgo de la empresa o menos liquidez, no necesariamente una oportunidad.',
    ],
  },
  monedaPago: {
    titulo: 'Dólar MEP o dólar cable',
    texto: [
      'Es el tipo de dólar en el que llegan los pagos. Con dólar MEP la plata se cobra en una cuenta en Argentina; con dólar cable (CCL), la empresa paga en el exterior y tu broker te lo acredita como dólar cable.',
      'Para cobrar en tu cuenta local, un pago en cable se puede pasar a MEP, y esa operación tiene un costo. Conviene mirar en qué dólar paga antes de comprar.',
    ],
  },
  minimaInversion: {
    titulo: 'Mínima inversión',
    texto: [
      'Es lo que cuesta comprar la cantidad mínima que se puede operar (la lámina mínima) al precio indicado.',
      'Es una referencia: tu broker puede pedir un monto mayor o cobrar comisiones aparte.',
    ],
  },
  monitor: {
    titulo: 'Monitor de EFE',
    texto: [
      'Es una selección de ONs que el equipo de EFE sigue de cerca.',
      'Que una ON esté en el monitor no quiere decir que sea para vos: no es una recomendación de inversión ni tiene en cuenta tu perfil.',
    ],
  },
  calendario: {
    titulo: 'Calendario de cobros',
    texto: [
      'Muestra, mes por mes, cuánto paga cada ON cada 100 de valor nominal, entre intereses y devolución de capital.',
      'Sirve para ver en qué meses llegan los pagos. Son los pagos del contrato: si la empresa no paga o vendés antes, no se cumplen.',
    ],
  },
} as const satisfies Record<string, { titulo: string; texto: readonly string[] }>;

export type TerminoId = keyof typeof TERMINOS;
