import { ETIQUETAS_CATEGORIA_INFORME } from '@efe/shared/schemas';
import { FileQuestion, Lock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Aparecer, ErrorCarga, Esqueleto, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api-error';
import { fechaInforme } from '../formato';
import { useInforme } from '../hooks';
import { MarkdownInforme } from '../MarkdownInforme';

function DetalleEsqueleto() {
  return (
    <div className="efe-esqueleto-grupo space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Cargando el informe…</span>
      <Esqueleto className="h-3.5 w-1/3" />
      <Esqueleto className="h-4 w-full" />
      <Esqueleto className="h-4 w-4/5" />
      <Esqueleto className="mt-4 h-40 w-full rounded-xl" />
    </div>
  );
}

// Un informe completo. Si es Premium y el plan no lo incluye, la API no manda el cuerpo.
export function InformePage() {
  const { slug = '' } = useParams();
  const consulta = useInforme(slug);
  const informe = consulta.data;
  const noExiste = consulta.error instanceof ApiError && consulta.error.status === 404;

  return (
    <Pagina titulo={informe?.titulo ?? 'Informe'} volverA="/mas/informes">
      {consulta.isPending ? (
        <DetalleEsqueleto />
      ) : noExiste ? (
        <Vacio
          icono={FileQuestion}
          titulo="No encontramos este informe"
          texto="Puede que el link esté mal o que ya no esté publicado."
          accion={
            <Button asChild variant="outline">
              <Link to="/mas/informes">Ver los informes</Link>
            </Button>
          }
        />
      ) : consulta.isError || !informe ? (
        <ErrorCarga
          mensaje="No pudimos cargar el informe."
          onReintentar={() => void consulta.refetch()}
        />
      ) : (
        <Aparecer>
          <div className="space-y-3">
            <p className="eyebrow">
              {ETIQUETAS_CATEGORIA_INFORME[informe.categoria]} · {fechaInforme(informe.publicadoEn)}
            </p>
            <p className="text-base leading-relaxed text-muted-foreground">{informe.resumen}</p>
          </div>

          {informe.cuerpo === null ? (
            <div className="flex items-start gap-3 rounded-xl border bg-gold/10 p-4">
              <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div className="space-y-1">
                <p className="font-medium">Este informe completo es para el plan Premium</p>
                <p className="text-sm text-muted-foreground">
                  Con tu plan podés leer el resumen de arriba.
                </p>
              </div>
            </div>
          ) : (
            <article className="rounded-xl border bg-card p-4 lg:p-6">
              <MarkdownInforme texto={informe.cuerpo} />
            </article>
          )}

          <p className="text-xs text-muted-foreground">
            Es información general: no es una recomendación de inversión ni asesoramiento
            personalizado.
          </p>
        </Aparecer>
      )}
    </Pagina>
  );
}
