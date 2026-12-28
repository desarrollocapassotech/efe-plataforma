import { compararFechas, hoy, type Fecha } from '@efe/shared/fechas';
import { calcularInversion, fechaLiquidacion, formatearDecimal } from '@efe/shared/renta-fija';
import type { ONDetalle } from '@efe/shared/schemas';
import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { Ayuda } from '@/components/Ayuda';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fechaCorta } from '@/lib/fechas-ui';
import { procesarEntradaMonto } from '@/lib/montos';
import { cn } from '@/lib/utils';
import { conSimbolo, porcentaje, simbolo, supuestosDe } from '../formato';
import { Termino } from './Termino';

const VISIBLES = 6;
const FECHA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

/** Barra de cuánto de lo que cobrás es interés y cuánto devolución de capital. */
function PartesCobro({
  intereses,
  capital,
  moneda,
}: {
  intereses: string;
  capital: string;
  moneda: ONDetalle['monedaEmision'];
}) {
  const total = Number(intereses) + Number(capital);
  const pct = total > 0 ? Math.round((Number(intereses) / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-primary/20" aria-hidden>
        <div className="bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between gap-3 text-xs tabular-nums">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
          <Termino id="cupon">Intereses</Termino> {conSimbolo(intereses, moneda)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary/30" aria-hidden />
          Capital {conSimbolo(capital, moneda)}
        </span>
      </div>
    </div>
  );
}

/**
 * Calculadora de rendimiento (Etapa 3, módulo 2 B): con el precio, la fecha y el valor nominal,
 * cuánto pagás, qué cobrás y la TIR. Los cálculos son los de `@efe/shared/renta-fija`.
 */
export function Calculadora({ on }: { on: ONDetalle }) {
  const hoyAR = hoy();
  const [precio, setPrecio] = useState(() =>
    procesarEntradaMonto(on.precio ? formatearDecimal(on.precio.precio) : ''),
  );
  const [vn, setVn] = useState(() => procesarEntradaMonto('1000'));
  // Una compra de hoy se liquida mañana: con esa fecha la TIR da igual que en la ficha.
  const [fecha, setFecha] = useState<string>(() => fechaLiquidacion(hoyAR));
  const [todos, setTodos] = useState(false);

  const fechaOk =
    FECHA_VALIDA.test(fecha) &&
    (on.fechaEmision === null || compararFechas(fecha as Fecha, on.fechaEmision) >= 0);
  const resultado = useMemo(() => {
    if (!fechaOk || !precio.valor || !vn.valor) return null;
    if (Number(precio.valor) <= 0 || Number(vn.valor) <= 0) return null;
    try {
      return calcularInversion({
        precio: precio.valor,
        fechaCompra: fecha as Fecha,
        valorNominal: vn.valor,
        flujos: on.flujos,
      });
    } catch {
      return null;
    }
  }, [fechaOk, precio.valor, vn.valor, fecha, on.flujos]);

  const m = on.monedaEmision;
  const cobros = resultado?.cobros ?? [];
  const visibles = todos ? cobros : cobros.slice(0, VISIBLES);
  const diferenciaNegativa = resultado ? resultado.diferencia.startsWith('-') : false;

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Calculator className="h-4 w-4 text-primary" aria-hidden />
          Calculá cuánto cobrarías
        </h2>
        <Termino id="calculadora" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="calc-precio">Precio cada 100 ({simbolo(m)})</Label>
          <Input
            id="calc-precio"
            inputMode="decimal"
            value={precio.texto}
            onChange={(e) => setPrecio(procesarEntradaMonto(e.target.value))}
            placeholder="98,50"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <Label htmlFor="calc-vn">Cantidad (valor nominal)</Label>
            <Termino id="valorNominal" />
          </div>
          <Input
            id="calc-vn"
            inputMode="decimal"
            value={vn.texto}
            onChange={(e) => setVn(procesarEntradaMonto(e.target.value))}
            placeholder="1.000"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <Label htmlFor="calc-fecha">Fecha de liquidación</Label>
            <Termino id="calculadora" />
          </div>
          <Input
            id="calc-fecha"
            type="date"
            value={fecha}
            min={on.fechaEmision ?? undefined}
            onChange={(e) => setFecha(e.target.value)}
          />
        </div>
      </div>

      {!fechaOk ? (
        <p className="text-sm text-warning">
          {on.fechaEmision
            ? `La fecha de compra no puede ser anterior a la emisión (${fechaCorta(on.fechaEmision)}).`
            : 'Revisá la fecha de compra.'}
        </p>
      ) : !resultado ? (
        <p className="text-sm text-muted-foreground">Completá el precio y el valor nominal.</p>
      ) : cobros.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Después de esa fecha la ON ya no tiene pagos.
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/50 p-3">
              <dt className="text-xs text-muted-foreground">Pagás</dt>
              <dd className="font-semibold tabular-nums">{conSimbolo(resultado.costo, m)}</dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <dt className="text-xs text-muted-foreground">Cobrás en total</dt>
              <dd className="font-semibold tabular-nums">
                {conSimbolo(resultado.totalACobrar, m)}
              </dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <dt className="text-xs text-muted-foreground">Diferencia</dt>
              <dd
                className={cn(
                  'font-semibold tabular-nums',
                  diferenciaNegativa ? 'text-destructive' : 'text-success',
                )}
              >
                {diferenciaNegativa ? '' : '+'}
                {conSimbolo(resultado.diferencia, m)}
              </dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <dt className="text-xs text-muted-foreground">
                <Termino id="tir">Rinde por año</Termino>
              </dt>
              <dd className="font-semibold tabular-nums">{porcentaje(resultado.tir)}</dd>
            </div>
          </dl>
          <PartesCobro
            intereses={resultado.totalIntereses}
            capital={resultado.totalAmortizacion}
            moneda={m}
          />

          <div className="space-y-2">
            <h3 className="text-sm font-medium">Lo que cobrarías</h3>
            <ul className="divide-y rounded-lg border text-sm">
              {visibles.map((c) => (
                <li key={c.fecha} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>{fechaCorta(c.fecha)}</span>
                  <span className="font-medium tabular-nums">{conSimbolo(c.total, m)}</span>
                </li>
              ))}
            </ul>
            {cobros.length > VISIBLES && (
              <button
                type="button"
                onClick={() => setTodos((v) => !v)}
                className="text-sm font-medium text-primary"
              >
                {todos ? 'Ver menos' : `Ver los ${cobros.length} pagos`}
              </button>
            )}
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-x-5">
        <Ayuda titulo="Qué supone este cálculo" boton="Qué supone">
          <ul className="list-disc space-y-1 pl-5">
            {supuestosDe(on).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Ayuda>
        <Termino id="cambioDePrecio" className="min-h-10 text-sm font-medium text-primary">
          ¿Y si cambia el precio?
        </Termino>
      </div>
    </section>
  );
}
