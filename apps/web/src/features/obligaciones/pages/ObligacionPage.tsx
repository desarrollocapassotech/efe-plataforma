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
import {
  Check,
  ChevronDown,
  Clock,
  FileQuestion,
  Hourglass,
  PieChart,
  Star,
  Tag,
  TriangleAlert,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api-error';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion, FilaAyuda } from '../components/Avisos';
import { Calculadora } from '../components/Calculadora';
import { LeyYPago, LiquidezConVolumen, ParidadEtiqueta } from '../components/IndicadoresON';
import { ConAnalizador } from '../components/ConAnalizador';
import { Semaforo } from '../components/Semaforo';
import { Termino } from '../components/Termino';
import {
  aniosHasta,
  conSimbolo,
  cuandoCorto,
  enAnios,
  mesesTexto,
  minimaTexto,
  numero,
  PLAZO_LARGO_ANIOS,
  plazoCorto,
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

/** Un "Ver más" dentro de una tarjeta, para el texto largo que no hace falta leer siempre. */
function Plegable({ texto, children }: { texto: string; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="flex min-h-10 items-center gap-1 text-sm font-medium text-primary"
      >
        {texto}
        <ChevronDown className={cn('h-4 w-4 transition', abierto && 'rotate-180')} aria-hidden />
      </button>
      {abierto && <div className="pt-1">{children}</div>}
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
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Cuándo paga</h2>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          cada 100 VN
          <Termino id="cronograma" />
        </span>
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
                  {pagado && <Check className="ml-1 inline h-3.5 w-3.5" aria-label="pagado" />}
                </p>
                {capital && (
                  <p className="text-xs text-muted-foreground">
                    Interés {numero(f.interes)} + capital {numero(f.amortizacion)}
                  </p>
                )}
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
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {[on.ticker, emisor.sector].filter(Boolean).join(' · ')}
            {on.enMonitor && (
              <span className="flex h-6 items-center gap-1 rounded-full bg-primary/10 px-2 text-xs font-medium text-primary">
                <Star className="h-3 w-3 fill-primary" aria-hidden />
                Monitor EFE
              </span>
            )}
          </p>
        </div>
        {analisis.tir !== null && precio ? (
          <div className="space-y-2">
            <div>
              <p className="text-4xl font-semibold tabular-nums">{porcentaje(analisis.tir)}</p>
              <p className="text-sm">
                <Termino id="tir">por año {enMoneda}</Termino>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="flex h-7 items-center gap-1 rounded-full bg-muted px-2.5 tabular-nums">
                <Tag className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span className="sr-only">Precio </span>
                {conSimbolo(precio.precio, m)}
              </span>
              <span className="flex h-7 items-center gap-1 rounded-full bg-muted px-2.5 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span className="sr-only">Precio actualizado </span>
                {cuandoCorto(cuandoSePrecio(precio))}
              </span>
            </div>
            {(analisis.paridad !== null ||
              precio.montoOperado !== null ||
              precio.montoOperadoPesos !== null) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <ParidadEtiqueta paridad={analisis.paridad} />
                <LiquidezConVolumen precio={precio} />
                <Termino id="volumen" />
              </div>
            )}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Tag className="h-4 w-4" aria-hidden />
            Sin precio todavía: probá la calculadora.
          </p>
        )}
      </section>

      <dl className="grid grid-cols-2 gap-3">
        <Dato etiqueta="Vence">
          {fechaCorta(on.fechaVencimiento)}
          <span className="block text-xs font-normal text-muted-foreground">
            {plazoCorto(hoyAR, on.fechaVencimiento)}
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
        <div className="col-span-2 rounded-lg bg-muted/50 p-3">
          <p className="pb-1.5 text-xs text-muted-foreground">
            <Termino id="ley">Ley y pago</Termino>
          </p>
          <LeyYPago on={on} className="text-sm" />
        </div>
      </dl>

      <section className="space-y-2 rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">¿Qué tan sólida es la empresa?</h2>
          <Termino id="semaforo" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Semaforo clasificacion={emisor.clasificacion} largo className="text-sm font-medium" />
          {on.calificacion && (
            <span className="flex h-7 items-center gap-1 rounded-full bg-muted px-2.5 text-xs">
              <Termino id="calificacion">{on.calificacion}</Termino>
            </span>
          )}
        </div>
        {emisor.clasificacion && emisor.criterio && (
          <Plegable texto="Por qué">
            <p className="whitespace-pre-line text-sm text-muted-foreground">{emisor.criterio}</p>
            {(on.calificadora || emisor.clasificadoEn) && (
              <p className="pt-2 text-xs text-muted-foreground">
                {on.calificadora && `Calificación de ${on.calificadora}. `}
                {emisor.clasificadoEn && `Análisis de EFE del ${fechaCorta(emisor.clasificadoEn)}.`}
              </p>
            )}
          </Plegable>
        )}
      </section>

      {on.notas && (
        <section className="space-y-1 rounded-xl border bg-card p-4">
          <h2 className="font-semibold">Comentarios de EFE</h2>
          <p className="whitespace-pre-line text-sm text-muted-foreground">{on.notas}</p>
        </section>
      )}

      <div className="space-y-2">
        {tirAlta && (
          <FilaAyuda
            icono={TriangleAlert}
            tono="alerta"
            texto="Rinde mucho para ser en dólares"
            id="tirAlta"
          />
        )}
        {plazo >= PLAZO_LARGO_ANIOS && (
          <FilaAyuda
            icono={Hourglass}
            texto={`Vence en más de ${PLAZO_LARGO_ANIOS} años`}
            id="plazoLargo"
          />
        )}
        <FilaAyuda icono={PieChart} texto="Mejor no poner todo en una empresa" id="diversificar" />
      </div>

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
