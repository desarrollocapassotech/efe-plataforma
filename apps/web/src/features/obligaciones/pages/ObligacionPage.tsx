import { compararFechas, hoy } from '@efe/shared/fechas';
import { describirCuando, mesesDePago, totalFlujo } from '@efe/shared/renta-fija';
import {
  ETIQUETAS_FRECUENCIA_ON,
  ETIQUETAS_LEY_ON,
  ETIQUETAS_MONEDA_EMISION_ON,
  ETIQUETAS_MONEDA_PAGO_ON,
  ETIQUETAS_TIPO_TASA_ON,
  type ONDetalle,
} from '@efe/shared/schemas';
import { ChevronDown, FileQuestion } from 'lucide-react';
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

/** Cuándo se actualizó el precio; si la API todavía no manda la hora, el día del precio. */
const cuandoSePrecio = (p: { fecha: string; actualizadoEn?: string }) =>
  p.actualizadoEn ? describirCuando(p.actualizadoEn) : `el ${fechaCorta(p.fecha)}`;

function Dato({ etiqueta, children }: { etiqueta: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 font-semibold leading-snug">{children}</dd>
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

/** Una sección que arranca cerrada, para que la ficha no sea larguísima en el celular. */
function Desplegable({
  titulo,
  children,
  inicial = false,
}: {
  titulo: string;
  children: ReactNode;
  inicial?: boolean;
}) {
  const [abierto, setAbierto] = useState(inicial);
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left font-semibold transition hover:bg-accent"
      >
        {titulo}
        <ChevronDown
          className={cn(
            'h-5 w-5 shrink-0 text-muted-foreground transition',
            abierto && 'rotate-180',
          )}
          aria-hidden
        />
      </button>
      {abierto && <div className="border-t px-4 pb-4 pt-2">{children}</div>}
    </section>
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
        <h2 className="font-semibold">Cuándo paga</h2>
        <p className="text-sm text-muted-foreground">
          Lo que paga por cada 100 de valor nominal, entre <Termino id="cupon">intereses</Termino> y{' '}
          <Termino id="amortizacion">devolución del capital</Termino>.
        </p>
      </div>
      <ul className="divide-y rounded-lg border text-sm">
        {visibles.map((f) => {
          const pagado = compararFechas(f.fecha, hoyAR) <= 0;
          const capital = Number(f.amortizacion) > 0;
          return (
            <li
              key={f.fecha}
              className={cn(
                'flex items-center justify-between gap-3 px-3 py-2.5 tabular-nums',
                pagado && 'text-muted-foreground',
              )}
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {fechaCorta(f.fecha)}
                  {pagado && <span className="ml-1 text-xs font-normal">(pagado)</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {capital
                    ? `Interés ${numero(f.interes)} + capital ${numero(f.amortizacion)}`
                    : 'Solo interés'}
                </p>
              </div>
              <span className="shrink-0 font-semibold">{conSimbolo(totalFlujo(f), m)}</span>
            </li>
          );
        })}
      </ul>
      {pagados.length > 0 && (
        <button
          type="button"
          onClick={() => setVerPagados((v) => !v)}
          className="min-h-10 text-sm font-medium text-primary"
        >
          {verPagados
            ? 'Ocultar los pagos anteriores'
            : pagados.length === 1
              ? 'Ver el pago anterior'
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
  const enMoneda = enDolares ? 'en dólares' : 'en pesos';

  return (
    <Aparecer>
      {/* Lo principal: qué es y cuánto rinde, en palabras. */}
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div className="space-y-0.5">
          <p className="text-lg font-semibold leading-snug">{emisor.nombre}</p>
          <p className="text-sm text-muted-foreground">
            {[on.ticker, emisor.sector].filter(Boolean).join(' · ')}
          </p>
          {on.enMonitor && <p className="text-xs font-medium text-primary">En el monitor de EFE</p>}
        </div>
        {analisis.tir !== null && precio ? (
          <div className="space-y-1">
            <p className="text-3xl font-semibold tabular-nums">{porcentaje(analisis.tir)}</p>
            <p className="text-sm">
              <Termino id="tir">por año {enMoneda}</Termino>
            </p>
            <p className="text-sm text-muted-foreground">
              Es lo que rendiría si la comprás hoy a {conSimbolo(precio.precio, m)} (precio
              actualizado {cuandoSePrecio(precio)}), la tenés hasta que vence el{' '}
              {fechaCorta(on.fechaVencimiento)} y la empresa paga todo en fecha.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Todavía no hay un precio cargado. Podés probar la calculadora de abajo con el precio que
            veas en tu broker.
          </p>
        )}
      </section>

      <dl className="grid grid-cols-2 gap-3">
        <Dato etiqueta="Vence">
          {fechaCorta(on.fechaVencimiento)}
          <span className="block text-xs font-normal text-muted-foreground">
            {plazoTexto(hoyAR, on.fechaVencimiento)}
          </span>
        </Dato>
        <Dato etiqueta="Próximo pago">
          {analisis.proximoPago ? (
            <>
              {fechaCorta(analisis.proximoPago.fecha)}
              <span className="block text-xs font-normal text-muted-foreground">
                {conSimbolo(totalFlujo(analisis.proximoPago), m)} cada 100
              </span>
            </>
          ) : (
            'No quedan pagos'
          )}
        </Dato>
        <Dato etiqueta="Paga">
          {ETIQUETAS_FRECUENCIA_ON[on.frecuencia]}
          {meses && (
            <span className="block text-xs font-normal text-muted-foreground">En {meses}</span>
          )}
        </Dato>
        <Dato etiqueta={on.monedaPago ? <Termino id="monedaPago">Cobrás en</Termino> : 'Moneda'}>
          {on.monedaPago ? ETIQUETAS_MONEDA_PAGO_ON[on.monedaPago] : ETIQUETAS_MONEDA_EMISION_ON[m]}
        </Dato>
      </dl>

      <section className="space-y-2 rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">¿Qué tan sólida es la empresa?</h2>
          <Termino id="semaforo" />
        </div>
        <Semaforo clasificacion={emisor.clasificacion} largo className="text-sm font-medium" />
        {emisor.clasificacion && emisor.criterio && (
          <p className="whitespace-pre-line text-sm text-muted-foreground">{emisor.criterio}</p>
        )}
        {on.calificacion && (
          <p className="text-sm text-muted-foreground">
            <Termino id="calificacion">Calificación</Termino>: {on.calificacion}
            {on.calificadora ? ` (${on.calificadora})` : ''}
          </p>
        )}
        {emisor.clasificadoEn && (
          <p className="text-xs text-muted-foreground">
            Análisis de EFE actualizado el {fechaCorta(emisor.clasificadoEn)}
          </p>
        )}
      </section>

      {on.notas && (
        <section className="space-y-1 rounded-xl border bg-card p-4">
          <h2 className="font-semibold">Comentarios de EFE</h2>
          <p className="whitespace-pre-line text-sm text-muted-foreground">{on.notas}</p>
        </section>
      )}

      <Consejo>
        {tirAlta && (
          <p>
            Esta ON rinde mucho para ser en dólares. Un rendimiento alto puede reflejar más riesgo
            de que la empresa no pague, menos facilidad para venderla o un plazo largo.
          </p>
        )}
        {plazo >= PLAZO_LARGO_ANIOS && (
          <p>
            Vence en más de {PLAZO_LARGO_ANIOS} años. Si vas a necesitar la plata antes, tendrías
            que venderla al precio que haya ese día, que puede ser más alto o más bajo.
          </p>
        )}
        <p>
          Poner mucho de tu capital en una sola empresa aumenta el riesgo: si a esa empresa le va
          mal, te afecta todo junto.
        </p>
      </Consejo>

      <Calculadora on={on} />
      <Cronograma on={on} hoyAR={hoyAR} />

      <Desplegable titulo="Más datos de la ON">
        <p className="pb-1 text-sm text-muted-foreground">{on.nombre}</p>
        <dl className="divide-y">
          <Fila etiqueta={<Termino id="duration">Duration</Termino>}>
            {enAnios(analisis.durationModificada)}
          </Fila>
          <Fila etiqueta={<Termino id="paridad">Paridad</Termino>}>
            {porcentaje(analisis.paridad)}
          </Fila>
          <Fila etiqueta={<Termino id="valorTecnico">Valor técnico</Termino>}>
            {conSimbolo(analisis.valorTecnico, m)}
          </Fila>
          <Fila etiqueta="Moneda">{ETIQUETAS_MONEDA_EMISION_ON[m]}</Fila>
          <Fila etiqueta={<Termino id="ley">Ley</Termino>}>{ETIQUETAS_LEY_ON[on.ley]}</Fila>
          <Fila etiqueta="Emisión">
            {on.fechaEmision ? fechaCorta(on.fechaEmision) : 'Sin dato'}
          </Fila>
          <Fila etiqueta="Tasa">
            {on.tipoTasa === 'CERO_CUPON'
              ? ETIQUETAS_TIPO_TASA_ON.CERO_CUPON
              : `${porcentaje(on.tasaAnual)} anual, ${ETIQUETAS_TIPO_TASA_ON[on.tipoTasa].toLowerCase()}`}
          </Fila>
          {on.descripcionTasa && <Fila etiqueta="Cómo se calcula">{on.descripcionTasa}</Fila>}
          <Fila etiqueta={<Termino id="amortizacion">Devolución del capital</Termino>}>
            {on.amortizacion}
          </Fila>
          {on.laminaMinima && <Fila etiqueta="Lámina mínima">{numero(on.laminaMinima, 0)} VN</Fila>}
          {minima && (
            <Fila etiqueta={<Termino id="minimaInversion">Mínima inversión</Termino>}>
              {minima}
            </Fila>
          )}
          {precio && (
            <Fila etiqueta="Fuente del precio">
              {precio.fuente}, {cuandoSePrecio(precio)}
            </Fila>
          )}
        </dl>
      </Desplegable>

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
