import type { PagoProximo } from '@efe/shared/renta-fija';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** "lunes 28/12" */
export function diaYFecha(fecha: string): string {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const dia = DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
  return `${dia} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** Por cada 100 VN, con coma decimal y sin ceros de más: "4,25", "0", "33,3333". */
export function monto(valor: string): string {
  const [entero = '0', dec = ''] = valor.split('.');
  const recortado = dec.replace(/0+$/, '');
  return recortado ? `${entero},${recortado}` : entero;
}

/** "0.0000" → true. Sin pasar a number: los montos son strings decimales. */
const esCero = (valor: string) => !/[1-9]/.test(valor);

const escapar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface PagoConNombre extends PagoProximo {
  nombre: string;
}

/** Mail diario a los admins con los pagos de las ONs de los próximos días. */
export function mailPagosON(
  pagos: readonly PagoConNombre[],
  desde: string,
  hasta: string,
  nombre: string | null,
): { asunto: string; texto: string; html: string } {
  const cuantos = pagos.length === 1 ? '1 pago' : `${pagos.length} pagos`;
  const asunto = `ONs: ${cuantos} entre el ${diaYFecha(desde)} y el ${diaYFecha(hasta)}`;
  const saludo = nombre ? `Hola, ${nombre.split(' ')[0]}:` : 'Hola:';
  const intro = `Estas son las fechas de cobro de las ONs publicadas en EFE entre el ${diaYFecha(desde)} y el ${diaYFecha(hasta)}. Los montos son por cada 100 de valor nominal.`;
  const cierre =
    'Si alguna fecha no coincide con lo que anunció el emisor, corregí el cronograma de esa ON en el admin.';

  const lineas = pagos.map((p) => {
    const partes = [`renta ${monto(p.interes)}`];
    if (!esCero(p.amortizacion)) partes.push(`amortización ${monto(p.amortizacion)}`);
    return `- ${diaYFecha(p.fecha)}: ${p.ticker} (${p.emisor}), ${partes.join(' y ')}`;
  });
  const texto = [saludo, '', intro, '', ...lineas, '', cierre, '', 'EFE Capital'].join('\n');

  const celda = 'padding:8px 10px;border-bottom:1px solid #e5e7eb;';
  const num = `${celda}text-align:right;font-variant-numeric:tabular-nums;`;
  const filas = pagos
    .map(
      (p) => `<tr>
<td style="${celda}white-space:nowrap;">${escapar(diaYFecha(p.fecha))}</td>
<td style="${celda}"><strong>${escapar(p.ticker)}</strong><br><span style="color:#6b7280;">${escapar(p.emisor)}</span></td>
<td style="${num}">${monto(p.interes)}</td>
<td style="${num}">${esCero(p.amortizacion) ? '—' : monto(p.amortizacion)}</td>
</tr>`,
    )
    .join('\n');
  const th = 'padding:8px 10px;border-bottom:2px solid #d1d5db;font-size:12px;color:#6b7280;';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111827;max-width:600px;">
<p>${escapar(saludo)}</p>
<p>${escapar(intro)}</p>
<table style="border-collapse:collapse;width:100%;font-size:14px;">
<thead><tr>
<th style="${th}text-align:left;">Fecha</th>
<th style="${th}text-align:left;">ON</th>
<th style="${th}text-align:right;">Renta</th>
<th style="${th}text-align:right;">Amortización</th>
</tr></thead>
<tbody>
${filas}
</tbody>
</table>
<p>${escapar(cierre)}</p>
<p style="color:#6b7280;">EFE Capital</p>
</div>`;
  return { asunto, texto, html };
}
