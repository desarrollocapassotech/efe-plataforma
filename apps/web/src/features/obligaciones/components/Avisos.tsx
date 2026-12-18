import { Lightbulb, Lock } from 'lucide-react';
import type { ReactNode } from 'react';

export function AvisoNoRecomendacion() {
  return (
    <p className="text-xs text-muted-foreground">
      Es información general: no es una recomendación de inversión ni asesoramiento personalizado.
      Antes de invertir, mirá que el plazo y el riesgo vayan con lo que necesitás.
    </p>
  );
}

/** Lo que ve quien no tiene el analizador en su plan. */
export function AvisoPremium() {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-gold/10 p-4">
      <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="space-y-2">
        <p className="font-medium">El analizador de obligaciones negociables es del plan Premium</p>
        <p className="text-sm text-muted-foreground">
          Incluye la ficha de cada ON con su rendimiento y su cronograma de pagos, una calculadora
          para ver cuánto cobrarías, la comparación entre ONs, la curva de rendimientos y el
          semáforo de EFE sobre cada empresa.
        </p>
      </div>
    </div>
  );
}

/** Una explicación que aparece según lo que se está mirando (ej. una TIR muy alta). */
export function Consejo({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-primary/5 p-3 text-sm">
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
      <div className="space-y-1 text-muted-foreground">{children}</div>
    </div>
  );
}
