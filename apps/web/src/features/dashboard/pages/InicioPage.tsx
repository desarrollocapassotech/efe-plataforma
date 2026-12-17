import type { Moneda } from '@efe/shared/dinero';
import { hoy, periodoDe } from '@efe/shared/fechas';
import { Plus, Receipt } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Aparecer, ErrorCarga, Vacio } from '@/components/Estados';
import { MesNavigator } from '@/components/MesNavigator';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { NOMBRE_MONEDA } from '@/features/cuentas/tipos';
import { WidgetIndicadores } from '@/features/indicadores/components/WidgetIndicadores';
import { useCargaRapida } from '@/features/movimientos/carga-rapida-context';
import { Segmentado } from '@/features/movimientos/components/Selectores';
import { useObjetivos } from '@/features/objetivos/hooks';
import { OfrecerRecordatorios } from '@/features/recordatorios/OfrecerRecordatorios';
import { useMe } from '@/features/perfil/hooks';
import { useTarjetas } from '@/features/tarjetas/hooks';
import { nombrePeriodo } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { EsqueletoInicio } from '../components/EsqueletoInicio';
import { GastosPorCategoria } from '../components/GastosPorCategoria';
import { ObjetivosInicio } from '../components/ObjetivosInicio';
import { ResumenDelMes } from '../components/ResumenDelMes';
import { TarjetasInicio } from '../components/TarjetasInicio';
import { useResumenMensual } from '../hooks';

/**
 * Inicio: pocas tarjetas y claras. Primero cuánto te queda (la respuesta que se busca al
 * abrir la app), después en qué se fue, tarjetas, objetivos y dólar. Sin gráficos de
 * evolución ni comparaciones: solo lo del mes elegido.
 * Sin conversión entre monedas (decisión #2 de ARCHITECTURE §11): se elige cuál ver.
 */
export function InicioPage() {
  const { data: me } = useMe();
  const { abrir } = useCargaRapida();
  const navigate = useNavigate();
  const mesActual = periodoDe(hoy());
  const [periodo, setPeriodo] = useState(mesActual);
  const [monedaElegida, setMonedaElegida] = useState<Moneda | null>(null);

  const resumen = useResumenMensual(periodo);
  // Los bloques de Inicio se piden en paralelo (ver precarga.ts). Hasta que estén los
  // principales se ve el esqueleto completo, y después entran todos juntos en cascada.
  const tarjetas = useTarjetas();
  const objetivos = useObjetivos();
  const listo = !resumen.isPending && !tarjetas.isPending && !objetivos.isPending;

  const monedas = resumen.data?.monedas ?? [];
  const disponibles = monedas.map((m) => m.moneda);
  // Derivada (sin efectos): la elegida si tiene datos este mes, si no la principal o la primera.
  const moneda: Moneda | undefined =
    (monedaElegida && disponibles.includes(monedaElegida) ? monedaElegida : undefined) ??
    (disponibles.includes('ARS') ? 'ARS' : disponibles[0]);
  const delMes = monedas.find((m) => m.moneda === moneda);

  return (
    <Pagina titulo={me?.nombre ? `Hola, ${me.nombre}` : 'Hola'} marca>
      <MesNavigator periodo={periodo} onChange={setPeriodo} />

      {!listo ? (
        <EsqueletoInicio />
      ) : (
        <Aparecer>
          {disponibles.length > 1 && moneda && (
            <Segmentado
              etiqueta="Moneda"
              opciones={disponibles.map((m) => ({ valor: m, nombre: NOMBRE_MONEDA[m] }))}
              valor={moneda}
              onChange={setMonedaElegida}
            />
          )}

          {resumen.isError && !resumen.data ? (
            <ErrorCarga
              mensaje={resumen.error.message}
              onReintentar={() => void resumen.refetch()}
            />
          ) : !delMes ? (
            <Vacio
              icono={Receipt}
              titulo={`Nada cargado en ${nombrePeriodo(periodo).toLowerCase()}`}
              accion={
                <Button onClick={() => abrir({ modo: 'nuevo', tipo: 'GASTO' })}>
                  <Plus /> Cargar
                </Button>
              }
            />
          ) : (
            <div
              className={cn(
                'space-y-4 transition-opacity',
                resumen.isPlaceholderData && 'opacity-60',
              )}
            >
              <ResumenDelMes
                resumen={delMes}
                onCargar={(tipo) => abrir({ modo: 'nuevo', tipo })}
                onVerObjetivos={() => void navigate('/objetivos')}
              />
              {delMes.porCategoria.length > 0 && (
                <GastosPorCategoria resumen={delMes} periodo={periodo} />
              )}
            </div>
          )}

          <OfrecerRecordatorios />

          <TarjetasInicio moneda={moneda ?? 'ARS'} periodo={periodo} />

          <ObjetivosInicio />

          <WidgetIndicadores />
        </Aparecer>
      )}
    </Pagina>
  );
}
