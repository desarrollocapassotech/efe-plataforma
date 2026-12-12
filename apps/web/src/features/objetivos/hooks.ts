import { periodoDe } from '@efe/shared/fechas';
import { aportePorPorcentaje } from '@efe/shared/objetivos';
import type {
  ActualizarAporte,
  ActualizarObjetivo,
  CrearAporte,
  CrearObjetivo,
  Objetivo,
} from '@efe/shared/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  actualizarAporte,
  actualizarObjetivo,
  borrarAporte,
  borrarObjetivo,
  crearAporte,
  crearObjetivo,
  listarObjetivos,
  obtenerObjetivo,
} from './api';
import { useResumenMensual } from '@/features/dashboard/hooks';

export const claveObjetivos = ['objetivos'] as const;

export function useObjetivos(habilitado = true) {
  return useQuery({ queryKey: claveObjetivos, queryFn: listarObjetivos, enabled: habilitado });
}

export function useObjetivo(id: string) {
  return useQuery({ queryKey: [...claveObjetivos, id], queryFn: () => obtenerObjetivo(id) });
}

/** Objetivos y resumen: lo puesto en objetivos se resta en Inicio ("Te queda este mes"). */
function useInvalidarObjetivos() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: claveObjetivos }),
      queryClient.invalidateQueries({ queryKey: ['resumen'] }),
    ]);
}

export function useCrearObjetivo() {
  const invalidar = useInvalidarObjetivos();
  return useMutation({ mutationFn: (d: CrearObjetivo) => crearObjetivo(d), onSuccess: invalidar });
}

export function useActualizarObjetivo() {
  const invalidar = useInvalidarObjetivos();
  return useMutation({
    mutationFn: ({ id, datos }: { id: string; datos: ActualizarObjetivo }) =>
      actualizarObjetivo(id, datos),
    onSuccess: invalidar,
  });
}

export function useBorrarObjetivo() {
  const invalidar = useInvalidarObjetivos();
  return useMutation({ mutationFn: (id: string) => borrarObjetivo(id), onSuccess: invalidar });
}

export function useCrearAporte() {
  const invalidar = useInvalidarObjetivos();
  return useMutation({
    mutationFn: ({ id, datos }: { id: string; datos: CrearAporte }) => crearAporte(id, datos),
    onSuccess: invalidar,
  });
}

/** Marca o desmarca un aporte como ahorro previo. */
export function useActualizarAporte() {
  const invalidar = useInvalidarObjetivos();
  return useMutation({
    mutationFn: ({
      id,
      aporteId,
      datos,
    }: {
      id: string;
      aporteId: string;
      datos: ActualizarAporte;
    }) => actualizarAporte(id, aporteId, datos),
    onSuccess: invalidar,
  });
}

export function useBorrarAporte() {
  const invalidar = useInvalidarObjetivos();
  return useMutation({
    mutationFn: ({ id, aporteId }: { id: string; aporteId: string }) => borrarAporte(id, aporteId),
    onSuccess: invalidar,
  });
}

/**
 * Aporte recomendado para un objetivo con porcentaje de ingresos: ese porcentaje de los
 * ingresos del mes de `fecha` (en la moneda del objetivo). null si el objetivo no tiene
 * porcentaje o si ese mes no hubo ingresos. Reusa el resumen mensual de Inicio (mismo cache).
 */
export function useAporteSugerido(objetivo: Objetivo | undefined, fecha: string) {
  const periodo = periodoDe(fecha);
  const resumen = useResumenMensual(periodo);
  const porcentaje = objetivo?.porcentajeIngresos;
  if (!objetivo || !porcentaje || !resumen.data || resumen.data.periodo !== periodo) return null;
  const ingresos = resumen.data.monedas.find((m) => m.moneda === objetivo.moneda)?.ingresos;
  const monto = ingresos ? aportePorPorcentaje(ingresos, porcentaje) : null;
  return monto ? { monto, porcentaje, periodo, ingresos: ingresos! } : null;
}
