import { compararFechas, hoy } from '@efe/shared/fechas';
import { mesesDePago, totalFlujo } from '@efe/shared/renta-fija';
import {
  ETIQUETAS_FRECUENCIA_ON,
  ETIQUETAS_LEY_ON,
  ETIQUETAS_MONEDA_EMISION_ON,
  ETIQUETAS_MONEDA_PAGO_ON,
  ETIQUETAS_TIPO_TASA_ON,
  type ONDetalle,
} from '@efe/shared/schemas';
import { FileQuestion } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api-error';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion, Consejo } from '../components/Avisos';
import { Calculadora } from '../components/Calculadora';
import { ConAnalizador } from '../components/ConAnalizador';
import { Semaforo } from '../components/Semaforo';
import { Termino } from '../components/Termino';
import {
  aniosHasta,
  conSimbolo,
  enAnios,
  mesesTexto,
  minimaTexto,
  numero,
  PLAZO_LARGO_ANIOS,
  plazoTexto,
  porcentaje,
  TIR_ALTA_USD,
} from '../formato';
import { useON } from '../hooks';

function Dato({ etiqueta, children }: { etiqueta: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function Fila({ etiqueta, children }: { etiqueta: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function Cronograma({ on, hoyAR }: { on: ONDetalle; hoyAR: string }) {
  const [verPagados, setVerPagados] = useState(false);
  const pagados = on.flujos.filter((f) => compararFechas(f.fecha, hoyAR) <= 0);
  const visibles = verPagados
    ? on.flujos
    : on.flujos.filter((f) => compararFechas(f.fecha, hoyAR) > 0);
  const m = on.monedaEmision;
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div className="space-y-1">
        <h2 className="font-semibold">Cronograma de pagos</h2>
        <p className="text-sm text-muted-foreground">
          Cada 100 de valor nominal. Cómo se calculan los <Termino id="cupon">intereses</Termino> y
          qué es la <Termino id="amortizacion">amortización</Termino>.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-2 font-medium">Fecha</th>
              <th className="py-2 pr-2 text-right font-medium">Interés</th>
              <th className="py-2 pr-2 text-right font-medium">Capital</th>
              <th className="py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibles.map((f) => {
              const pagado = compararFechas(f.fecha, hoyAR) <= 0;
              const total = totalFlujo(f);
              return (
                <tr key={f.fecha} className={cn('tabular-nums', pagado && 'text-muted-foreground')}>
                  <td className="py-2 pr-2">
                    {fechaCorta(f.fecha)}
                    {pagado && <span className="ml-1 text-xs">(pagado)</span>}
                  </td>
                  <td className="py-2 pr-2 text-right">{numero(f.interes)}</td>
                  <td className="py-2 pr-2 text-right">{numero(f.amortizacion)}</td>
                  <td className="py-2 text-right font-medium">{conSimbolo(total, m)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pagados.length > 0 && (
        <button
          type="button"
          onClick={() => setVerPagados((v) => !v)}
          className="text-sm font-medium text-primary"
        >
          {verPagados
            ? 'Ocultar los pagos anteriores'
            : `Ver los ${pagados.length} pagos anteriores`}
        </button>
      )}
    </section>
  );
}

function Ficha({ on }: { on: ONDetalle }) {
  const hoyAR = hoy();
  const { analisis, precio, emisor } = on;
  const m = on.monedaEmision;
  const enDolares = m !== 'ARS';
  const tirAlta = enDolares && analisis.tir !== null && Number(analisis.tir) >= TIR_ALTA_USD;
  const plazo = aniosHasta(hoyAR, on.fechaVencimiento);
  const meses = mesesTexto(mesesDePago(on.flujos, hoyAR));
  const minima = minimaTexto(on, precio?.precio);

  return (
    <Aparecer>
      <div className="space-y-1">
        <p className="eyebrow">
          {ETIQUETAS_MONEDA_EMISION_ON[m]} · {plazoTexto(hoyAR, on.fechaVencimiento)}
        </p>
        {on.enMonitor && <p className="text-xs font-medium text-primary">En el monitor de EFE</p>}
        <p className="text-base font-medium leading-snug">{on.nombre}</p>
      </div>

      <section className="space-y-2 rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">{emisor.nombre}</h2>
          <Termino id="semaforo" />
        </div>
        {emisor.sector && <p className="text-sm text-muted-foreground">{emisor.sector}</p>}
        <Semaforo clasificacion={emisor.clasificacion} largo className="text-sm font-medium" />
        {emisor.clasificacion && emisor.criterio && (
          <p className="whitespace-pre-line text-sm text-muted-foreground">{emisor.criterio}</p>
        )}
        {emisor.clasificadoEn && (
          <p className="text-xs text-muted-foreground">
            Análisis de EFE actualizado el {fechaCorta(emisor.clasificadoEn)}
          </p>
        )}
      </section>

      <section className="space-y-3">
        {precio ? (
          <p className="text-sm text-muted-foreground">
            Al precio de {conSimbolo(precio.precio, m)} del {fechaCorta(precio.fecha)} (
            {precio.fuente}):
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Todavía no hay un precio cargado. Podés probar la calculadora de abajo con el precio que
            veas en tu broker.
          </p>
        )}
        <dl className="grid grid-cols-2 gap-3">
          <Dato etiqueta={<Termino id="tir">TIR</Termino>}>{porcentaje(analisis.tir)}</Dato>
          <Dato etiqueta={<Termino id="duration">Duration</Termino>}>
            {enAnios(analisis.durationModificada)}
          </Dato>
          <Dato etiqueta={<Termino id="paridad">Paridad</Termino>}>
            {porcentaje(analisis.paridad)}
          </Dato>
          <Dato etiqueta={<Termino id="valorTecnico">Valor técnico</Termino>}>
            {conSimbolo(analisis.valorTecnico, m)}
          </Dato>
        </dl>
        {analisis.proximoPago && (
          <p className="text-sm">
            Próximo pago:{' '}
            <span className="font-medium">{fechaCorta(analisis.proximoPago.fecha)}</span>,{' '}
            {conSimbolo(totalFlujo(analisis.proximoPago), m)} cada 100 VN.
          </p>
        )}
      </section>

      {tirAlta && (
        <Consejo>
          <p>
            Esta ON rinde mucho para ser en dólares. Un rendimiento alto puede reflejar más riesgo
            de que la empresa no pague, menos facilidad para venderla o un plazo largo.
          </p>
        </Consejo>
      )}
      {plazo >= PLAZO_LARGO_ANIOS && (
        <Consejo>
          <p>
            Vence en más de {PLAZO_LARGO_ANIOS} años. Si vas a necesitar la plata antes, tendrías
            que venderla al precio que haya ese día, que puede ser más alto o más bajo.
          </p>
        </Consejo>
      )}
      <Consejo>
        <p>
          Poner mucho de tu capital en una sola empresa aumenta el riesgo: si a esa empresa le va
          mal, te afecta todo junto.
        </p>
      </Consejo>

      <section className="rounded-xl border bg-card px-4 py-2">
        <h2 className="py-2 font-semibold">Ficha</h2>
        <dl className="divide-y">
          <Fila etiqueta="Moneda">{ETIQUETAS_MONEDA_EMISION_ON[m]}</Fila>
          {on.monedaPago && (
            <Fila etiqueta={<Termino id="monedaPago">Se cobra en</Termino>}>
              {ETIQUETAS_MONEDA_PAGO_ON[on.monedaPago]}
            </Fila>
          )}
          <Fila etiqueta={<Termino id="ley">Ley</Termino>}>{ETIQUETAS_LEY_ON[on.ley]}</Fila>
          <Fila etiqueta="Emisión">
            {on.fechaEmision ? fechaCorta(on.fechaEmision) : 'Sin dato'}
          </Fila>
          <Fila etiqueta="Vencimiento">{fechaCorta(on.fechaVencimiento)}</Fila>
          <Fila etiqueta="Tasa">
            {on.tipoTasa === 'CERO_CUPON'
              ? ETIQUETAS_TIPO_TASA_ON.CERO_CUPON
              : `${porcentaje(on.tasaAnual)} anual, ${ETIQUETAS_TIPO_TASA_ON[on.tipoTasa].toLowerCase()}`}
          </Fila>
          {on.descripcionTasa && <Fila etiqueta="Cómo se calcula">{on.descripcionTasa}</Fila>}
          <Fila etiqueta="Pagos">{ETIQUETAS_FRECUENCIA_ON[on.frecuencia]}</Fila>
          {meses && <Fila etiqueta="Paga en">{meses}</Fila>}
          <Fila etiqueta={<Termino id="amortizacion">Amortización</Termino>}>
            {on.amortizacion}
          </Fila>
          <Fila etiqueta="Calificación">
            {on.calificacion
              ? `${on.calificacion}${on.calificadora ? ` (${on.calificadora})` : ''}`
              : 'Sin dato'}
          </Fila>
          {on.laminaMinima && <Fila etiqueta="Lámina mínima">{numero(on.laminaMinima, 0)} VN</Fila>}
          {minima && (
            <Fila etiqueta={<Termino id="minimaInversion">Mínima inversión</Termino>}>
              {minima}
            </Fila>
          )}
        </dl>
      </section>

      {on.notas && (
        <section className="space-y-1 rounded-xl border bg-card p-4">
          <h2 className="font-semibold">Comentarios de EFE</h2>
          <p className="whitespace-pre-line text-sm text-muted-foreground">{on.notas}</p>
        </section>
      )}

      <Calculadora on={on} />
      <Cronograma on={on} hoyAR={hoyAR} />
      <AvisoNoRecomendacion />
    </Aparecer>
  );
}

function Contenido({ ticker }: { ticker: string }) {
  const consulta = useON(ticker, true);
  const noExiste = consulta.error instanceof ApiError && consulta.error.status === 404;
  if (consulta.isPending) return <Cargando texto="Cargando la ON…" forma="detalle" />;
  if (noExiste) {
    return (
      <Vacio
        icono={FileQuestion}
        titulo="No encontramos esta ON"
        texto="Puede que el link esté mal o que ya no esté publicada."
        accion={
          <Button asChild variant="outline">
            <Link to="/mas/ons">Ver las ONs</Link>
          </Button>
        }
      />
    );
  }
  if (consulta.isError) {
    return (
      <ErrorCarga mensaje="No pudimos cargar la ON." onReintentar={() => void consulta.refetch()} />
    );
  }
  return <Ficha on={consulta.data} />;
}

// Ficha de una ON, con la calculadora y el cronograma.
export function ObligacionPage() {
  const { ticker = '' } = useParams();
  return (
    <Pagina titulo={ticker.toUpperCase()} volverA="/mas/ons">
      <ConAnalizador>
        <Contenido ticker={ticker} />
      </ConAnalizador>
    </Pagina>
  );
}
