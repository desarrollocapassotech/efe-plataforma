import { describe, expect, it } from 'vitest';
import { especiesDeON, leerNumero, leerPreciosPegados, type ONParaPegado } from './pegado';

const ONS: ONParaPegado[] = [
  { id: 'a', ticker: 'YMCXO', monedaEmision: 'USD' },
  { id: 'b', ticker: 'TLCMD', monedaEmision: 'USD' },
  { id: 'c', ticker: 'PNDCO', monedaEmision: 'ARS' },
  { id: 'd', ticker: 'GNCXO', monedaEmision: 'DOLAR_LINKED' },
  { id: 'e', ticker: 'MGCHO', monedaEmision: 'USD' },
];

describe('leerNumero', () => {
  it('entiende formato argentino y punto decimal', () => {
    expect(leerNumero('1.234,56')).toBe('1234.56');
    expect(leerNumero('98,5')).toBe('98.5');
    expect(leerNumero('98.50')).toBe('98.50');
    expect(leerNumero('1.234')).toBe('1234');
    expect(leerNumero('US$98,10')).toBe('98.10');
    expect(leerNumero('abc')).toBeNull();
    expect(leerNumero('1,2,3')).toBeNull();
  });
});

describe('especiesDeON', () => {
  it('las ON en dólares se buscan por la especie MEP', () => {
    expect(especiesDeON(ONS[0]!)).toEqual(['YMCXD']);
    expect(especiesDeON(ONS[1]!)).toEqual(['TLCMD']);
    expect(especiesDeON(ONS[2]!)).toEqual(['PNDCO']);
  });
});

describe('leerPreciosPegados', () => {
  it('lee una tabla con tabulaciones y descarta lo que no está en la lista', () => {
    const texto = [
      'Símbolo\tÚltimo Operado\tVariación Diaria\tCantidad Compra\tPrecio Compra',
      'YMCXO\t102.350,00\t1,20%\t5.000\t102.100,00',
      'YMCXD\t98,50\t0,51%\t1.000\t98,10',
      'TLCMD\t-\t0,00%\t0\t95,00',
      'PNDCO\t1.050,25\t-0,30%\t200\t1.049,00',
      'ARC1D\t101,00\t0,10%\t10\t100,50',
      'GNCXO\t1.300,00\t0,00%\t10\t1.299,00',
    ].join('\n');
    const r = leerPreciosPegados(texto, ONS);
    expect(r.encontrados).toEqual([
      {
        id: 'a',
        ticker: 'YMCXO',
        especie: 'YMCXD',
        precio: '98.50',
        revisar: false,
        montoOperado: null,
        montoOperadoPesos: null,
      },
      {
        id: 'c',
        ticker: 'PNDCO',
        especie: 'PNDCO',
        precio: '1050.25',
        revisar: false,
        montoOperado: null,
        montoOperadoPesos: null,
      },
    ]);
    expect(r.sinPrecio).toEqual(['TLCMD']);
    expect(r.noEncontrados).toEqual(['MGCHO']);
    expect(r.aMano).toEqual(['GNCXO']);
  });

  it('toma el monto operado de la tabla que baja Traer de IOL', () => {
    const texto = [
      'Símbolo\tÚltimo Operado\tVariación Diaria\tMáximo\tMonto Operado\tT. I. R.',
      'YMCXD YPF 2031\t98,50\t0,51%\t99,00\t39.430,52\t0,00 %',
      'YMCXO YPF 2031\t140.100,00\t0,40%\t141.000,00\t85.120.300,50\t0,00 %',
      'PNDCO Pan American\t1.050,25\t-0,30%\t1.060,00\t-\t0,00 %',
    ].join('\n');
    const r = leerPreciosPegados(texto, ONS);
    expect(
      r.encontrados.map((e) => [e.ticker, e.precio, e.montoOperado, e.montoOperadoPesos]),
    ).toEqual([
      ['YMCXO', '98.50', '39430.52', '85120300.50'],
      ['PNDCO', '1050.25', '0', '0'],
    ]);
  });

  it('saltea el nombre de la especie y el plazo aunque tengan números', () => {
    const texto = 'YMCXD\tYPF S.A. Clase 25 Vto. 2031\t48hs\t99,10\t-0,20%';
    expect(leerPreciosPegados(texto, ONS).encontrados[0]?.precio).toBe('99.10');
  });

  it('sigue en los renglones siguientes si la página partió la fila', () => {
    const texto = [
      'YMCXD',
      'YPF Clase 25',
      '18/12 16:59',
      '98,75',
      '0,4%',
      'MGCHD',
      '-',
      '0%',
    ].join('\n');
    const r = leerPreciosPegados(texto, ONS);
    expect(r.encontrados.map((e) => [e.ticker, e.precio])).toEqual([['YMCXO', '98.75']]);
    expect(r.sinPrecio).toEqual(['MGCHO']);
  });

  it('entiende texto separado por espacios con punto decimal', () => {
    const r = leerPreciosPegados('MGCHD 101.20 0.15% 3000', ONS);
    expect(r.encontrados).toEqual([
      {
        id: 'e',
        ticker: 'MGCHO',
        especie: 'MGCHD',
        precio: '101.20',
        revisar: false,
        montoOperado: null,
        montoOperadoPesos: null,
      },
    ]);
  });

  it('marca para revisar un precio en dólares fuera de lo habitual', () => {
    const r = leerPreciosPegados('YMCXD\t9.850,00', ONS);
    expect(r.encontrados[0]).toMatchObject({ precio: '9850.00', revisar: true });
  });

  it('sin texto, todas quedan sin encontrar', () => {
    const r = leerPreciosPegados('', ONS);
    expect(r.encontrados).toEqual([]);
    expect(r.noEncontrados).toEqual(['YMCXO', 'TLCMD', 'PNDCO', 'MGCHO']);
  });
});
