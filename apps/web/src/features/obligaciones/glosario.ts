import { CORTES_LIQUIDEZ_ARS, CORTES_LIQUIDEZ_USD } from '@efe/shared/renta-fija';

/** "250.000": los cortes de liquidez, con puntos de miles. */
const miles = (n: string) => new Intl.NumberFormat('es-AR').format(Number(n));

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
      'En la lista: menos de 100% es paridad baja, de 100% a 103% está a la par y más de 103% es paridad alta.',
    ],
  },
  volumen: {
    titulo: 'Volumen operado y liquidez',
    texto: [
      'Es cuánta plata se compró y vendió de esta ON en el día del último precio. Se mira por separado en dólares y en pesos, porque cada una se opera aparte.',
      'Con mucho volumen suele ser más fácil comprarla o venderla rápido y a un precio parecido al de pantalla. Con poco volumen (liquidez baja) puede costar más encontrar con quién operar.',
      `En dólares: menos de USD ${miles(CORTES_LIQUIDEZ_USD.media)} es baja, hasta USD ${miles(CORTES_LIQUIDEZ_USD.alta)} media y más, alta. En pesos: menos de $ ${miles(CORTES_LIQUIDEZ_ARS.media)} es baja, hasta $ ${miles(CORTES_LIQUIDEZ_ARS.alta)} media y más, alta.`,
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
      'Cada punto es una ON: a la derecha, más duration (en años, cuánto tarda en recuperarse lo invertido y cuánto se mueve el precio si cambian las tasas); hacia arriba, más TIR por año.',
      'La línea punteada es la tendencia: el rendimiento que en promedio pide el mercado para cada plazo.',
      'Arriba de la línea: rinde más que otras de plazo parecido. Puede estar barata o el mercado ve más riesgo en esa empresa.',
      'Debajo de la línea: rinde menos para ese plazo. Suele estar más cara o la empresa se considera más segura.',
    ],
  },
  monedaPago: {
    titulo: 'Dólar MEP o dólar cable',
    texto: [
      'Es el tipo de dólar en el que llegan los pagos. Con dólar MEP la plata se cobra en una cuenta en Argentina; con dólar cable (CCL), la empresa paga en el exterior y tu broker te lo acredita como dólar cable.',
      'Para cobrar en tu cuenta local, un pago en cable se puede pasar a MEP, y esa operación tiene un costo. Conviene mirar en qué dólar paga antes de comprar.',
    ],
  },
  laminaMinima: {
    titulo: 'Lámina mínima',
    texto: [
      'Es la menor cantidad de valor nominal que se puede comprar de una ON. Con lámina 1 podés empezar con muy poco; con lámina 1.000 necesitás comprar al menos 1.000 nominales.',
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
      'Muestra, mes por mes durante los próximos 12 meses, cuánto paga cada ON cada 100 de valor nominal, entre intereses y devolución de capital.',
      'Sirve para ver en qué meses llegan los pagos. Son los pagos del contrato: si la empresa no paga o vendés antes, no se cumplen.',
    ],
  },
  listado: {
    titulo: '¿Qué es una ON?',
    texto: [
      'Le prestás plata a una empresa y, a cambio, te paga intereses y te devuelve el capital en las fechas que fija el contrato. Se compran y venden en la bolsa.',
      'El % de cada una es cuánto rendiría por año si la comprás hoy y la tenés hasta que vence. Más rendimiento suele traer más riesgo.',
      'El punto de color es el semáforo de EFE sobre la empresa. Tocá una ON para ver su ficha, o "Comparar" para ponerla al lado de otras.',
    ],
  },
  comparar: {
    titulo: 'Cómo comparar',
    texto: [
      'Ves hasta tres ONs lado a lado, con los mismos datos en cada fila.',
      'Si una rinde bastante más que otra con un plazo parecido, mirá el semáforo: la diferencia suele ser el riesgo de la empresa o qué tan fácil es venderla.',
    ],
  },
  monedasDistintas: {
    titulo: 'Monedas distintas',
    texto: [
      'Estás comparando ONs en pesos y en dólares: sus rendimientos no se pueden comparar directamente, porque cada uno está en su moneda.',
    ],
  },
  calculadora: {
    titulo: 'La calculadora',
    texto: [
      'Poné el precio que ves en tu broker y cuánto querés comprar (valor nominal). Te muestra cuánto pagás, qué cobrarías y cuánto rinde por año.',
      'Si comprás hoy, la operación se liquida mañana: por eso la fecha arranca en mañana.',
    ],
  },
  cambioDePrecio: {
    titulo: '¿Y si cambia el precio?',
    texto: [
      'Si la mantenés hasta el vencimiento y la empresa paga, cobrás estos pagos aunque el precio suba o baje en el medio.',
      'Si la vendés antes, lo que ganes o pierdas depende del precio al que la vendas. Y el precio al que comprás sí cambia tu rendimiento: más barato, más rendimiento.',
    ],
  },
  cronograma: {
    titulo: 'Cuándo paga',
    texto: [
      'Lo que paga la ON por cada 100 de valor nominal en cada fecha, entre intereses y devolución del capital.',
      'Son los pagos del contrato: se cumplen si la empresa paga en fecha.',
    ],
  },
  tirAlta: {
    titulo: 'Rinde mucho para ser en dólares',
    texto: [
      'Un rendimiento alto puede reflejar más riesgo de que la empresa no pague, menos facilidad para venderla o un plazo largo.',
    ],
  },
  plazoLargo: {
    titulo: 'Plazo largo',
    texto: [
      'Si vas a necesitar la plata antes de que venza, tendrías que venderla al precio que haya ese día, que puede ser más alto o más bajo.',
    ],
  },
  diversificar: {
    titulo: 'Diversificar',
    texto: [
      'Poner mucho de tu capital en una sola empresa aumenta el riesgo: si a esa empresa le va mal, te afecta todo junto.',
    ],
  },
} as const satisfies Record<string, { titulo: string; texto: readonly string[] }>;

export type TerminoId = keyof typeof TERMINOS;
