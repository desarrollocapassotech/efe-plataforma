import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DolarApiProveedor } from './dolarapi';
import { ArgentinaDatosIpcProveedor, SeriesTiempoIpcProveedor } from './ipc';
import { ProveedorConRespaldo } from './respaldo';
import { ErrorProveedor } from './tipos';

/** Respuestas reales guardadas el 27/11/2026 (recortadas). */
const fixture = (nombre: string): unknown =>
  JSON.parse(
    readFileSync(resolve(__dirname, '../../../../test/fixtures/indicadores', nombre), 'utf8'),
  );

const responder = (cuerpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(cuerpo), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

afterEach(() => jest.restoreAllMocks());

describe('DolarApiProveedor', () => {
  it('mapea oficial, MEP (bolsa) y CCL con la fecha en Argentina y la fuente citada', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => responder(fixture('dolarapi-dolares.json')));
    const valores = await new DolarApiProveedor().obtener();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe('https://dolarapi.com/v1/dolares');
    const por = Object.fromEntries(valores.map((v) => [v.codigo, v]));
    expect(por.DOLAR_OFICIAL_VENTA).toEqual({
      codigo: 'DOLAR_OFICIAL_VENTA',
      fecha: '2026-11-27',
      valor: '1625',
      fuente: 'DolarApi (dolarhoy.com)',
      urlFuente: 'https://dolarapi.com',
    });
    expect(por.DOLAR_MEP_COMPRA!.valor).toBe('1660.5');
    expect(por.DOLAR_MEP_VENTA!.valor).toBe('1663');
    expect(por.DOLAR_CCL_VENTA!.valor).toBe('1754.5');
    // Blue, cripto, tarjeta y mayorista no se guardan.
    expect(valores).toHaveLength(6);
  });

  it('la fecha es el día en Argentina, no en UTC', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(() =>
      responder(
        ['oficial', 'bolsa', 'contadoconliqui'].map((casa) => ({
          casa,
          compra: 1,
          venta: 2,
          // 01:30 UTC del 28 = 22:30 del 27 en Argentina.
          fechaActualizacion: '2026-11-28T01:30:00.000Z',
        })),
      ),
    );
    const valores = await new DolarApiProveedor().obtener();
    expect(new Set(valores.map((v) => v.fecha))).toEqual(new Set(['2026-11-27']));
  });

  it('si cambia el formato falla de forma explícita', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => responder([{ casa: 'oficial', precio: 1625 }]));
    await expect(new DolarApiProveedor().obtener()).rejects.toThrow(/cambió el formato/);
  });

  it('si falta una casa falla', async () => {
    const sinCcl = (fixture('dolarapi-dolares.json') as { casa: string }[]).filter(
      (c) => c.casa !== 'contadoconliqui',
    );
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => responder(sinCcl));
    await expect(new DolarApiProveedor().obtener()).rejects.toThrow(/contadoconliqui/);
  });

  it('fuente caída o con error HTTP → ErrorProveedor', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(new DolarApiProveedor().obtener()).rejects.toBeInstanceOf(ErrorProveedor);
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => responder({}, 503));
    await expect(new DolarApiProveedor().obtener()).rejects.toThrow(/HTTP 503/);
  });
});

describe('IPC', () => {
  it('Series de Tiempo: calcula la variación mensual desde el índice, fecha = primer día del mes', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => responder(fixture('series-ipc-niveles.json')));
    const valores = await new SeriesTiempoIpcProveedor(12).obtener();
    expect(valores).toHaveLength(12);
    expect(valores.at(-1)).toEqual({
      codigo: 'IPC_MENSUAL',
      fecha: '2026-10-01',
      valor: '2.171792',
      fuente: 'INDEC vía datos.gob.ar',
      urlFuente: 'https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26',
    });
    // Mismo resultado que publica el INDEC redondeado a 1 decimal (ArgentinaDatos: 2.2).
    expect(Number(valores.at(-1)!.valor).toFixed(1)).toBe('2.2');
  });

  it('Series de Tiempo: no inventa la variación si falta un mes', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(() =>
      responder({
        data: [
          ['2026-07-01', 100],
          ['2026-09-01', 110],
          ['2026-10-01', 111.1],
        ],
      }),
    );
    const valores = await new SeriesTiempoIpcProveedor().obtener();
    expect(valores.map((v) => v.fecha)).toEqual(['2026-10-01']);
  });

  it('ArgentinaDatos: valor en % y fecha llevada al primer día del mes', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => responder(fixture('argentinadatos-inflacion.json')));
    const valores = await new ArgentinaDatosIpcProveedor(3).obtener();
    expect(valores.map((v) => [v.fecha, v.valor])).toEqual([
      ['2026-08-01', '1.7'],
      ['2026-09-01', '1.9'],
      ['2026-10-01', '2.2'],
    ]);
  });

  it('si Series de Tiempo falla se usa ArgentinaDatos', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((url) =>
        String(url).includes('datos.gob.ar')
          ? responder({}, 500)
          : responder(fixture('argentinadatos-inflacion.json')),
      );
    const proveedor = new ProveedorConRespaldo(
      new SeriesTiempoIpcProveedor(),
      new ArgentinaDatosIpcProveedor(1),
    );
    const valores = await proveedor.obtener();
    expect(valores).toEqual([
      expect.objectContaining({ fecha: '2026-10-01', fuente: 'ArgentinaDatos (INDEC)' }),
    ]);
  });

  it('si fallan las dos fuentes, el error llega al job', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => responder({}, 500));
    const proveedor = new ProveedorConRespaldo(
      new SeriesTiempoIpcProveedor(),
      new ArgentinaDatosIpcProveedor(),
    );
    await expect(proveedor.obtener()).rejects.toBeInstanceOf(ErrorProveedor);
  });
});
