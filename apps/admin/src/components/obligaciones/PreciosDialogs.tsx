import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardPaste, Download, Loader2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { CargarPrecioONSchema, type ONAdmin } from '@efe/shared/schemas';
import { hoy } from '@efe/shared/fechas';
import { leerPreciosPegados, type ResultadoPegado } from '@efe/shared/renta-fija';
import { Ayuda } from '@/components/Ayuda';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogForm,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AYUDA_PRECIO, CLAVE_ONS, numero, onsApi, simboloMoneda } from '@/lib/obligaciones';

/** Carga el precio de una sola ON (respaldo de la tabla pegada). */
export const PrecioONDialog = ({
  on,
  onOpenChange,
}: {
  on: ONAdmin | null;
  onOpenChange: (open: boolean) => void;
}) => (
  <Dialog open={Boolean(on)} onOpenChange={onOpenChange}>
    <DialogContent>
      {on && <FormPrecio key={on.id} on={on} onListo={() => onOpenChange(false)} />}
    </DialogContent>
  </Dialog>
);

const FormPrecio = ({ on, onListo }: { on: ONAdmin; onListo: () => void }) => {
  const qc = useQueryClient();
  const [precio, setPrecio] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [error, setError] = useState<string | null>(null);

  const guardar = useMutation({
    mutationFn: async () => {
      const r = CargarPrecioONSchema.safeParse({ precio: precio.replace(',', '.'), fecha });
      if (!r.success) {
        setError(r.error.issues[0]?.message ?? 'Revisá el precio');
        return null;
      }
      return onsApi.cargarPrecio(on.id, r.data);
    },
    onSuccess: (guardada) => {
      if (!guardada) return;
      qc.setQueryData([...CLAVE_ONS, on.id], guardada);
      void qc.invalidateQueries({ queryKey: CLAVE_ONS, exact: true });
      toast.success(`Precio de ${on.ticker} guardado`);
      onListo();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <DialogForm
      onSubmit={(e) => {
        e.preventDefault();
        guardar.mutate();
      }}
    >
      <DialogHeader>
        <DialogTitle>Precio de {on.ticker}</DialogTitle>
        <DialogDescription>{AYUDA_PRECIO[on.monedaEmision]}</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="pre-precio" className="eyebrow">
              Precio ({simboloMoneda(on.monedaEmision)})
            </Label>
            <Input
              id="pre-precio"
              inputMode="decimal"
              value={precio}
              onChange={(e) => {
                setPrecio(e.target.value);
                setError(null);
              }}
              placeholder="Ej.: 98,50"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pre-fecha" className="eyebrow">
              Fecha
            </Label>
            <Input
              id="pre-fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </DialogBody>
      <DialogFooter>
        <Button type="submit" disabled={guardar.isPending}>
          {guardar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar precio
        </Button>
      </DialogFooter>
    </DialogForm>
  );
};

/**
 * Pegar la tabla de cotizaciones de ON copiada de IOL o Portfolio Personal. Se leen los
 * precios de las ON de la lista de EFE, se muestra un resumen y se guardan al confirmar.
 */
export const PegarPreciosDialog = ({
  abierto,
  ons,
  onOpenChange,
}: {
  abierto: boolean;
  ons: ONAdmin[];
  onOpenChange: (open: boolean) => void;
}) => (
  <Dialog open={abierto} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-2xl">
      {abierto && <PegarPrecios ons={ons} onListo={() => onOpenChange(false)} />}
    </DialogContent>
  </Dialog>
);

const PegarPrecios = ({ ons, onListo }: { ons: ONAdmin[]; onListo: () => void }) => {
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [leido, setLeido] = useState<ResultadoPegado | null>(null);
  const porId = new Map(ons.map((o) => [o.id, o]));

  const guardar = useMutation({
    mutationFn: (r: ResultadoPegado) =>
      onsApi.cargarPrecios({
        fecha,
        precios: r.encontrados.map((e) => ({
          onId: e.id,
          precio: e.precio,
          // Solo si la tabla lo trae y tiene la forma que acepta la API (hasta 2 decimales).
          ...(e.montoOperado && /^\d{1,18}(\.\d{1,2})?$/.test(e.montoOperado)
            ? { montoOperado: e.montoOperado }
            : {}),
          ...(e.montoOperadoPesos && /^\d{1,18}(\.\d{1,2})?$/.test(e.montoOperadoPesos)
            ? { montoOperadoPesos: e.montoOperadoPesos }
            : {}),
        })),
      }),
    onSuccess: ({ actualizadas }) => {
      void qc.invalidateQueries({ queryKey: CLAVE_ONS });
      toast.success(
        actualizadas === 1 ? 'Se actualizó 1 precio' : `Se actualizaron ${actualizadas} precios`,
      );
      onListo();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Ayuda al pegado: la API baja la tabla pública de IOL y se lee igual que una pegada a mano.
  const traer = useMutation({
    mutationFn: onsApi.traerTablaIOL,
    onSuccess: (t) => {
      const fechaHoy = hoy();
      setTexto(t.texto);
      setFecha(fechaHoy);
      setLeido(leerPreciosPegados(t.texto, ons));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!leido) {
    return (
      <DialogForm
        onSubmit={(e) => {
          e.preventDefault();
          setLeido(leerPreciosPegados(texto, ons));
        }}
      >
        <DialogHeader>
          <DialogTitle>Pegar precios</DialogTitle>
          <DialogDescription>
            Traé la tabla de IOL o pegala acá.{' '}
            <Ayuda etiqueta="Cómo pegar precios">
              Tocá Traer de IOL para leer su tabla pública de cotizaciones, o abrí la tabla en IOL o
              Portfolio Personal, seleccioná todo (Ctrl+A), copiá y pegalo acá. Se toman solo las
              ONs de la lista de EFE y antes de guardar ves cada precio.
            </Ayuda>
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="peg-texto" className="eyebrow">
              Tabla copiada
            </Label>
            <Textarea
              id="peg-texto"
              rows={10}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="font-mono text-xs"
              placeholder="Pegá acá la tabla de cotizaciones"
              autoFocus
            />
          </div>
          <div className="space-y-1.5 sm:max-w-48">
            <Label htmlFor="peg-fecha" className="eyebrow">
              Fecha de los precios
            </Label>
            <Input
              id="peg-fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Las ONs en dólares se leen de su especie en dólares MEP (la que termina en D). Las dólar
            linked se cargan una por una, con el precio pasado a dólares.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => traer.mutate()}
            disabled={traer.isPending}
          >
            {traer.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Traer de IOL
          </Button>
          <Button type="submit" disabled={!texto.trim() || traer.isPending}>
            <ClipboardPaste className="h-4 w-4" />
            Leer precios
          </Button>
        </DialogFooter>
      </DialogForm>
    );
  }

  const nada = leido.encontrados.length === 0;
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {nada
            ? 'No se encontró ningún precio'
            : `${leido.encontrados.length} ${leido.encontrados.length === 1 ? 'precio' : 'precios'} para guardar`}
        </DialogTitle>
        <DialogDescription>
          {nada
            ? 'Revisá que la tabla sea la de obligaciones negociables y que estén las especies de la lista.'
            : 'Revisalos antes de guardar. Si ya había un precio de ese día, se reemplaza.'}
        </DialogDescription>
      </DialogHeader>

      <DialogBody className="space-y-4">
        {!nada && (
          <div className="border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">ON</th>
                  <th className="px-3 py-2 font-medium">Especie leída</th>
                  <th className="px-3 py-2 text-right font-medium">Precio</th>
                  <th className="px-3 py-2 text-right font-medium">Anterior</th>
                </tr>
              </thead>
              <tbody>
                {leido.encontrados.map((e) => {
                  const on = porId.get(e.id);
                  const anterior = on?.precio;
                  return (
                    <tr key={e.id} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{e.ticker}</td>
                      <td className="px-3 py-2 text-muted-foreground">{e.especie}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {on ? `${simboloMoneda(on.monedaEmision)} ` : ''}
                        {numero(e.precio)}
                        {e.revisar && (
                          <span className="ml-2 text-xs font-medium text-warning">Revisar</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                        {anterior ? numero(anterior.precio) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <dl className="space-y-1.5 text-sm">
          {leido.sinPrecio.length > 0 && (
            <div>
              <dt className="inline text-muted-foreground">Sin operaciones (no se tocan): </dt>
              <dd className="inline">{leido.sinPrecio.join(', ')}</dd>
            </div>
          )}
          {leido.noEncontrados.length > 0 && (
            <div>
              <dt className="inline text-muted-foreground">No están en la tabla: </dt>
              <dd className="inline">{leido.noEncontrados.join(', ')}</dd>
            </div>
          )}
          {leido.aMano.length > 0 && (
            <div>
              <dt className="inline text-muted-foreground">Dólar linked, se cargan a mano: </dt>
              <dd className="inline">{leido.aMano.join(', ')}</dd>
            </div>
          )}
        </dl>
      </DialogBody>

      <DialogFooter>
        <Button variant="outline" onClick={() => setLeido(null)} disabled={guardar.isPending}>
          <Pencil className="h-4 w-4" />
          Cambiar el texto
        </Button>
        {!nada && (
          <Button onClick={() => guardar.mutate(leido)} disabled={guardar.isPending}>
            {guardar.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Guardar precios
          </Button>
        )}
      </DialogFooter>
    </>
  );
};
