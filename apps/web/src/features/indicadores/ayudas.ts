/** Qué es cada dato económico, en lenguaje simple (textos de Flor). */
export const AYUDAS = {
  OFICIAL: {
    titulo: 'Dólar oficial',
    texto: 'Es el dólar que comprás a través del banco, en tu homebanking.',
  },
  MEP: {
    titulo: 'Dólar MEP (o "bolsa")',
    texto:
      'Es el dólar que comprás a través de la bolsa, desde tu cuenta en un broker. Es legal y los dólares quedan en tu cuenta: los podés usar o pasar a tu banco. En los brokers se compra con un solo click.',
  },
  CCL: {
    titulo: 'Dólar CCL (contado con liquidación)',
    texto:
      'Es parecido al MEP, pero los dólares quedan en una cuenta en el exterior, no en Argentina.',
  },
  RIESGO_PAIS: {
    titulo: 'Riesgo país',
    texto:
      'Mide cuánta desconfianza hay hacia Argentina. Cuanto más alto, más interés piden los inversores para prestarle dólares al país. Por ejemplo: 600 puntos significan que piden 6 % extra por encima del rendimiento de los bonos del Tesoro de Estados Unidos (que son considerados los más seguros del mundo).',
  },
  CANJE: {
    titulo: 'Canje CCL / MEP',
    texto:
      'Es la diferencia en porcentaje entre el dólar CCL y el dólar MEP. Sirve para saber cuánto más caro (o barato) es sacar los dólares del país.',
  },
  INFLACION: {
    titulo: 'Inflación acumulada del año',
    texto:
      'Cuánto subieron los precios en lo que va del año, sumando la inflación de cada mes (IPC del INDEC). Sirve para saber si tus ahorros y tus ingresos le ganan a la suba de precios.',
  },
} as const;

export type ClaveAyuda = keyof typeof AYUDAS;
