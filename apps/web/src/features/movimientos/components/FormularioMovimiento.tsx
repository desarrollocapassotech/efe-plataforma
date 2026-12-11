import { esCero } from '@efe/shared/dinero';
import { hoy as hoyAR } from '@efe/shared/fechas';
import type { Categoria, Movimiento, TipoMovimiento } from '@efe/shared/schemas';
import { Link2Off, Loader2, Repeat, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Confirmacion } from '@/components/ui/confirmacion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PieFijo } from '@/components/ui/panel';
import { useCrearRecurrencia } from '@/features/recurrencias/hooks';
import { useBorrarCompra } from '@/features/tarjetas/hooks';
import { cn } from '@/lib/utils';
import type { BorradorCarga } from '../carga-rapida-context';
import { useActualizarMovimiento, useBorrarMovimiento, useCrearMovimiento } from '../hooks';
import {
  ErrorFormulario,
  GrillaCategorias,
  OPCIONES_TIPO,
  Segmentado,
  SelectorFecha,
} from './Selectores';

interface FormularioMovimientoProps {
  /** Alta (con el tipo inicial) o edición de un movimiento existente. */
  inicial: { tipo: TipoMovimiento } | Movimiento;
  /** Lo ya cargado si se vuelve desde "Tarjeta de crédito" (gana sobre `inicial`). */
  borrador?: BorradorCarga;
  categorias: Categoria[];
  onListo: () => void;
  /** Pasa a compra con tarjeta llevando lo ya cargado. */
  onConTarjeta?: (borrador: BorradorCarga) => void;
}

/**
 * Carga de un egreso o ingreso pensada para hacerse en dos toques: el monto ya está
 * enfocado, la fecha viene elegida (hoy) y la categoría es un toque en la grilla. Lo
 * opcional (nota, repetir) va al final. Sin cuentas ni moneda: todo va a la cuenta única en
 * pesos (decisión de producto del 30/11/2026); la API la resuelve si no se manda cuentaId.
 */
export function FormularioMovimiento({
  inicial,
  borrador,
  categorias,
  onListo,
  onConTarjeta,
}: FormularioMovimientoProps) {
  const existente = 'id' in inicial ? inicial : null;
  const [tipo, setTipo] = useState<TipoMovimiento>(inicial.tipo);
  const [monto, setMonto] = useState(borrador?.monto ?? existente?.monto ?? '');
  const [categoriaId, setCategoriaId] = useState<string | null>(
    borrador ? borrador.categoriaId : (existente?.categoria?.id ?? null),
  );
  const [fecha, setFecha] = useState(borrador?.fecha ?? existente?.fecha ?? hoyAR());
  const [descripcion, setDescripcion] = useState(
    borrador?.descripcion ?? existente?.descripcion ?? '',
  );
  // Una compra con tarjeta que pasa a contado: al guardar se crea el egreso y se borra la compra.
  const compraReemplazada =
    borrador?.reemplaza?.clase === 'compra' ? borrador.reemplaza.existente : null;
  const [repetir, setRepetir] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  const crear = useCrearMovimiento();
  const crearRecurrencia = useCrearRecurrencia();
  const actualizar = useActualizarMovimiento();
  const borrar = useBorrarMovimiento();
  const borrarCompra = useBorrarCompra();
  const guardando =
    crearRecurrencia.isPending ||
    actualizar.isPending ||
    (compraReemplazada !== null && (crear.isPending || borrarCompra.isPending));

  // Activas + (al editar) la categoría actual aunque esté archivada.
  const categoriasVisibles = categorias.filter(
    (c) => c.tipo === tipo && (!c.archivada || c.id === existente?.categoria?.id),
  );
  const categoria = categorias.find((c) => c.id === categoriaId) ?? null;
  const nombreTipo = tipo === 'GASTO' ? 'egreso' : 'ingreso';

  // Cambiar la forma de pago: alta (pasa a compra con lo cargado), edición de un egreso de
  // contado (lo reemplaza una compra) o una compra que pasó a contado (vuelve a la compra).
  // Los fijos no: el próximo mes se cargarían otra vez de contado.
  const pasarATarjeta =
    onConTarjeta && tipo === 'GASTO' && !existente?.recurrenciaId
      ? () => {
          const actual = { monto, categoriaId, fecha, descripcion };
          if (existente)
            onConTarjeta({ ...actual, reemplaza: { clase: 'movimiento', movimiento: existente } });
          else onConTarjeta({ ...actual, reemplaza: borrador?.reemplaza });
        }
      : undefined;

  const cambiarTipo = (nuevo: TipoMovimiento) => {
    setTipo(nuevo);
    setCategoriaId(null);
  };

  const guardar = async () => {
    setError(null);
    if (!monto || esCero(monto)) return setError('Falta ingresar monto');
    const nota = descripcion.trim();

    if (existente) {
      try {
        await actualizar.mutateAsync({
          id: existente.id,
          datos: { monto, categoriaId, fecha, descripcion: nota || null },
        });
        toast.success('Cambios guardados');
        onListo();
      } catch (e) {
        setError((e as Error).message);
      }
      return;
    }

    const nuevo = {
      datos: { tipo, monto, categoriaId, fecha, descripcion: nota || null },
      categoria: categoria
        ? {
            id: categoria.id,
            nombre: categoria.nombre,
            color: categoria.color,
            icono: categoria.icono,
          }
        : null,
    };

    if (compraReemplazada) {
      try {
        await crear.mutateAsync(nuevo);
      } catch (e) {
        return setError((e as Error).message);
      }
      try {
        await borrarCompra.mutateAsync(compraReemplazada.cuota.compraId);
        toast.success('Listo: ahora figura como pago de contado');
      } catch {
        toast.error(
          'Se cargó el egreso, pero no pudimos borrar la compra con tarjeta. Borrala desde el resumen.',
        );
      }
      onListo();
      return;
    }

    if (repetir) {
      // Se crea la recurrencia: la API genera en el momento el movimiento de este mes.
      const dia = Number(fecha.slice(8, 10));
      try {
        await crearRecurrencia.mutateAsync({
          categoriaId,
          tipo,
          monto,
          descripcion:
            nota || categoria?.nombre || (tipo === 'GASTO' ? 'Egreso fijo' : 'Ingreso fijo'),
          frecuencia: 'MENSUAL',
          diaDelMes: dia,
          desde: fecha,
        });
        toast.success(`Listo: se va a cargar solo todos los ${dia} de cada mes`);
        onListo();
      } catch (e) {
        setError((e as Error).message);
      }
      return;
    }

    // Alta optimista: se cierra al toque y aparece en la lista; si falla, avisa.
    crear.mutate(nuevo);
    toast.success(tipo === 'GASTO' ? 'Egreso guardado' : 'Ingreso guardado');
    onListo();
  };

  const eliminar = async () => {
    if (!existente) return;
    try {
      await borrar.mutateAsync(existente.id);
      toast.success(tipo === 'GASTO' ? 'Egreso eliminado' : 'Ingreso eliminado');
      setConfirmarBorrar(false);
      onListo();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      {!existente && !compraReemplazada && (
        <Segmentado
          etiqueta="¿Qué querés cargar?"
          opciones={OPCIONES_TIPO}
          valor={tipo}
          onChange={cambiarTipo}
        />
      )}

      <div className="space-y-2">
        <Label htmlFor="movimiento-monto" className="sr-only">
          Monto
        </Label>
        <MoneyInput
          id="movimiento-monto"
          value={monto}
          onChange={setMonto}
          moneda={existente?.moneda ?? 'ARS'}
          tamano="grande"
          autoFocus={!existente}
          invalido={error === 'Falta ingresar monto'}
        />
      </div>

      {pasarATarjeta && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">¿Cómo pagaste?</h3>
          {/* Elegir tarjeta pasa al formulario de compra con lo ya cargado. */}
          <Segmentado
            etiqueta="¿Cómo pagaste?"
            opciones={[
              { valor: 'CONTADO', nombre: 'Contado' },
              { valor: 'TARJETA', nombre: 'Tarjeta de crédito' },
            ]}
            valor="CONTADO"
            onChange={(v) => v === 'TARJETA' && pasarATarjeta()}
          />
        </section>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{tipo === 'GASTO' ? '¿En qué?' : '¿De qué?'}</h3>
        <GrillaCategorias
          categorias={categoriasVisibles}
          valor={categoriaId}
          onChange={setCategoriaId}
          tipoAlta={tipo}
        />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">¿Cuándo?</h3>
        <SelectorFecha valor={fecha} onChange={setFecha} />
      </section>

      <div className="space-y-2">
        <Label htmlFor="movimiento-nota">Nota (opcional)</Label>
        <Input
          id="movimiento-nota"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder={
            tipo === 'GASTO' ? 'Ej. Compra en el supermercado' : 'Ej. Sueldo de noviembre'
          }
          maxLength={200}
        />
      </div>

      {!existente && !compraReemplazada && (
        <label className="flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3">
          <Repeat className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="flex-1 text-sm font-medium">Se repite todos los meses</span>
          <input
            type="checkbox"
            checked={repetir}
            onChange={(e) => setRepetir(e.target.checked)}
            className="h-5 w-5 accent-primary"
          />
        </label>
      )}

      {existente?.recurrenciaId && (
        <p className="flex gap-2 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
          <Link2Off className="mt-0.5 h-4 w-4 shrink-0" />
          Se carga solo cada mes. Este cambio no afecta a los meses que vienen.
        </p>
      )}

      <ErrorFormulario mensaje={error} />

      {existente && (
        <>
          <div className={cn('border-t pt-4')}>
            <Button
              type="button"
              variant="ghost"
              className="w-full text-destructive hover:text-destructive"
              onClick={() => setConfirmarBorrar(true)}
            >
              <Trash2 /> Eliminar {nombreTipo}
            </Button>
          </div>
          <Confirmacion
            abierta={confirmarBorrar}
            onAbiertaChange={setConfirmarBorrar}
            titulo={`¿Eliminar este ${nombreTipo}?`}
            mensaje="Se borra para siempre."
            textoConfirmar="Eliminar"
            destructiva
            cargando={borrar.isPending}
            onConfirmar={() => void eliminar()}
          />
        </>
      )}
      <PieFijo>
        <Button type="submit" size="lg" className="w-full" disabled={guardando}>
          {guardando && <Loader2 className="animate-spin" />}
          {existente || compraReemplazada
            ? 'Guardar cambios'
            : tipo === 'GASTO'
              ? 'Cargar gasto'
              : 'Cargar ingreso'}
        </Button>
      </PieFijo>
    </form>
  );
}
