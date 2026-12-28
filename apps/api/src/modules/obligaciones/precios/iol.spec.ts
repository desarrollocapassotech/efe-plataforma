import { AppException } from '../../../common/errors/app.exception';
import {
  cotizacionesDeFilas,
  FuentePreciosIOL,
  filasDeTablas,
  textoDeFilas,
  traerFilasIOL,
  URL_TABLA_IOL,
} from './iol';

// Forma de la tabla de IOL (armada del servidor): encabezado con th y una fila por especie.
const HTML = `
<html><head><script>var x = "<tr><td>NO</td></tr>";</script></head><body>
<table id="cotizaciones"><thead><tr>
  <th>S&iacute;mbolo</th><th>&Uacute;ltimo Operado</th><th>Variaci&oacute;n Diaria</th>
  <th>Monto Operado</th>
</tr></thead><tbody>
<tr class="fila">
  <td><a href="/titulo/cotizacion/BCBA/AEC3D"><b>AEC3D</b></a>
      <span class="nombre">Aeropuertos 2031</span></td>
  <td data-field="UltimoPrecio">103,00</td><td>0%</td><td>43.929,19</td>
</tr>
<tr><td><a href="/titulo/cotizacion/BCBA/AEC3O"><b>AEC3O</b></a></td><td>167.510,00</td><td>-1,57%</td><td>-</td></tr>
<tr><td><b>SINOD</b></td><td>-</td><td>0%</td><td>-</td></tr>
<tr><td><b>CEROD</b></td><td>0,00</td><td>0%</td><td>-</td></tr>
<tr><td>&nbsp;</td><td>&nbsp;</td></tr>
</tbody></table></body></html>`;

describe('tabla de IOL', () => {
  it('lee las filas con el texto de cada celda, sin scripts ni entidades', () => {
    const filas = filasDeTablas(HTML);
    expect(filas[0]).toEqual(['Símbolo', 'Último Operado', 'Variación Diaria', 'Monto Operado']);
    expect(filas[1]).toEqual(['AEC3D Aeropuertos 2031', '103,00', '0%', '43.929,19']);
    expect(filas).toHaveLength(5);
    expect(textoDeFilas(filas.slice(0, 2))).toBe(
      'Símbolo\tÚltimo Operado\tVariación Diaria\tMonto Operado\nAEC3D Aeropuertos 2031\t103,00\t0%\t43.929,19',
    );
  });

  it('toma la especie, el último operado y el monto operado; saltea guiones, ceros y encabezados', () => {
    expect(cotizacionesDeFilas(filasDeTablas(HTML))).toEqual([
      { especie: 'AEC3D', precio: '103.00', montoOperado: '43929.19' },
      { especie: 'AEC3O', precio: '167510.00', montoOperado: '0' },
    ]);
  });

  it('sin la columna Monto Operado en el encabezado, el monto queda sin dato', () => {
    expect(cotizacionesDeFilas([['YMCXD', '98,50', '0%', '1.000,00']])).toEqual([
      { especie: 'YMCXD', precio: '98.50', montoOperado: null },
    ]);
  });

  it('baja la página y la lee como fuente automática', async () => {
    const hacerFetch = jest.fn().mockResolvedValue(new Response(HTML, { status: 200 }));
    const fuente = new FuentePreciosIOL(hacerFetch as unknown as typeof fetch);
    await expect(fuente.obtener()).resolves.toHaveLength(2);
    expect(hacerFetch).toHaveBeenCalledWith(URL_TABLA_IOL, expect.any(Object));
  });

  it('falla con un error claro si IOL no responde o la página cambió', async () => {
    const caida = jest.fn().mockResolvedValue(new Response('', { status: 503 }));
    await expect(traerFilasIOL(caida as unknown as typeof fetch)).rejects.toThrow(
      'IOL respondió 503',
    );
    const otra = jest.fn().mockResolvedValue(new Response('<p>Mantenimiento</p>', { status: 200 }));
    await expect(traerFilasIOL(otra as unknown as typeof fetch)).rejects.toBeInstanceOf(
      AppException,
    );
    const red = jest.fn().mockRejectedValue(new Error('timeout'));
    await expect(traerFilasIOL(red as unknown as typeof fetch)).rejects.toThrow(
      'No se pudo leer la tabla de IOL: timeout',
    );
  });
});
