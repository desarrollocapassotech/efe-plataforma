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
  /** Lo ya cargado si se vuelve desde "Tarjeta de crédito". */
  borrador?: BorradorCarga;
  categorias: Categoria[];
  onListo: () => void;
  /** Pasa a compra con tarjeta llevando lo ya cargado. */
  onConTarjeta?: (borrador: BorradorCarga) => void;
}

/**
 * Carga de un gasto o ingreso pensada para hacerse en dos toques: el monto ya está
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
  const [monto, setMonto] = useState(existente?.monto ?? borrador?.monto ?? '');
  const [categoriaId, setCategoriaId] = useState<string | null>(
    existente?.categoria?.id ?? borrador?.categoriaId ?? null,
  );
  const [fecha, setFecha] = useState(existente?.fecha ?? borrador?.fecha ?? hoyAR());
  const [descripcion, setDescripcion] = useState(
    existente?.descripcion ?? borrador?.descripcion ?? '',
  );
  const [repetir, setRepetir] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  const crear = useCrearMovimiento();
  const crearRecurrencia = useCrearRecurrencia();
  const actualizar = useActualizarMovimiento();
  const borrar = useBorrarMovimiento();
  const guardando = crearRecurrencia.isPending || actualizar.isPending;

  // Activas + (al editar) la categoría actual aunque esté archivada.
  const categoriasVisibles = categorias.filter(
    (c) => c.tipo === tipo && (!c.archivada || c.id === existente?.categoria?.id),
  );
  const categoria = categorias.find((c) => c.id === categoriaId) ?? null;
  const nombreTipo = tipo === 'GASTO' ? 'gasto' : 'ingreso';

  const cambiarTipo = (nuevo: TipoMovimiento) => {
    setTipo(nuevo);
    setCategoriaId(null);
  };

  const guardar = async () => {
    setError(null);
    if (!monto || esCero(monto)) return setError('Poné cuánto fue.');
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

    if (repetir) {
      // Se crea la recurrencia: la API genera en el momento el movimiento de este mes.
      const dia = Number(fecha.slice(8, 10));
      try {
        await crearRecurrencia.mutateAsync({
          categoriaId,
          tipo,
          monto,
          descripcion:
            nota || categoria?.nombre || (tipo === 'GASTO' ? 'Gasto fijo' : 'Ingreso fijo'),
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
    crear.mutate({
      datos: { tipo, monto, categoriaId, fecha, descripcion: nota || null },
      categoria: categoria
        ? {
            id: categoria.id,
            nombre: categoria.nombre,
            color: categoria.color,
            icono: categoria.icono,
          }
        : null,
    });
    toast.success(tipo === 'GASTO' ? 'Gasto guardado' : 'Ingreso guardado');
    onListo();
  };

  const eliminar = async () => {
    if (!existente) return;
    try {
      await borrar.mutateAsync(existente.id);
      toast.success(tipo === 'GASTO' ? 'Gasto eliminado' : 'Ingreso eliminado');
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
      {!existente && (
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
          invalido={error === 'Poné cuánto fue.'}
        />
      </div>

      {!existente && onConTarjeta && tipo === 'GASTO' && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">¿Cómo pagaste?</h3>
          {/* Elegir tarjeta pasa al formulario de compra con lo ya cargado. */}
          <Segmentado
            etiqueta="¿Cómo pagaste?"
            opciones={[
              { valor: 'CONTADO', nombre: 'Efectivo o débito' },
              { valor: 'TARJETA', nombre: 'Tarjeta de crédito' },
            ]}
            valor="CONTADO"
            onChange={(v) =>
              v === 'TARJETA' && onConTarjeta({ monto, categoriaId, fecha, descripcion })
            }
          />
        </section>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{tipo === 'GASTO' ? '¿En qué?' : '¿De qué?'}</h3>
        {categoriasVisibles.length > 0 ? (
          <GrillaCategorias
            categorias={categoriasVisibles}
            valor={categoriaId}
            onChange={setCategoriaId}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No tenés categorías de {nombreTipo}s. Podés crearlas en Más → Categorías.
          </p>
        )}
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
          placeholder={tipo === 'GASTO' ? 'Ej. Súper del finde' : 'Ej. Sueldo de noviembre'}
          maxLength={200}
        />
      </div>

      {!existente && (
        <label className="flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3">
          <Repeat className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="flex-1 text-sm">
            <span className="block font-medium">Se repite todos los meses</span>
            <span className="block text-muted-foreground">
              Lo cargamos solos cada mes, el mismo día.
            </span>
          </span>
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
          Este {nombreTipo} se cargó solo porque se repite todos los meses. Si lo cambiás, los meses
          que vienen se siguen cargando igual.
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
          {existente ? 'Guardar cambios' : `Guardar ${nombreTipo}`}
        </Button>
      </PieFijo>
    </form>
  );
}
