import { Check, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useActualizarMe, useMe } from '@/features/perfil/hooks';
import { cn } from '@/lib/utils';

type Paso = 1 | 2;

/**
 * Onboarding en 2 pasos: el nombre y listo. Sin moneda ni cuentas (decisión de producto del
 * 30/11/2026): todo se maneja en pesos y en una sola cuenta, que la API crea al registrarse.
 */
export function OnboardingPage() {
  const { data: me } = useMe();
  const actualizarMe = useActualizarMe();

  const [paso, setPaso] = useState<Paso>(1);
  const [nombre, setNombre] = useState(me?.nombre ?? '');
  const [error, setError] = useState<string | null>(null);

  const guardarNombre = async () => {
    setError(null);
    if (!nombre.trim()) {
      setError('Contanos cómo te llamás.');
      return;
    }
    try {
      await actualizarMe.mutateAsync({ nombre: nombre.trim() });
      setPaso(2);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const terminar = () =>
    actualizarMe.mutate({ onboardingCompletado: true }, { onError: (e) => toast.error(e.message) });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="flex items-center justify-between">
        <Logo />
        <span className="text-sm text-muted-foreground" aria-live="polite">
          Paso {paso} de 2
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-1.5" aria-hidden>
        {[1, 2].map((n) => (
          <div key={n} className={cn('h-1.5 rounded-full', n <= paso ? 'bg-gold' : 'bg-muted')} />
        ))}
      </div>

      <div className="flex flex-1 flex-col pt-10">
        {paso === 1 && (
          <form
            className="flex flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              void guardarNombre();
            }}
          >
            <div className="flex-1 space-y-8">
              <h1 className="text-3xl font-semibold">¡Hola! Bienvenido a EFE Capital</h1>
              <div className="space-y-2">
                <Label htmlFor="onb-nombre" className="text-base">
                  ¿Cómo te llamás?
                </Label>
                <Input
                  id="onb-nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Tu nombre"
                  autoComplete="given-name"
                  maxLength={80}
                  className="h-12 text-lg"
                  autoFocus
                />
              </div>
            </div>
            {error && (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={actualizarMe.isPending}>
              {actualizarMe.isPending && <Loader2 className="animate-spin" />}
              Continuar
            </Button>
          </form>
        )}

        {paso === 2 && (
          <div className="flex flex-1 flex-col">
            <div className="flex-1 space-y-6">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success">
                <Check className="h-8 w-8" />
              </div>
              <h1 className="text-3xl font-semibold">
                ¡Listo{me?.nombre ? `, ${me.nombre}` : ''}!
              </h1>
              <ul className="space-y-4 text-lg">
                <li className="flex gap-3">
                  <span aria-hidden>➕</span> Anotá cada gasto o ingreso en segundos.
                </li>
                <li className="flex gap-3">
                  <span aria-hidden>📊</span> Mirá en Inicio cuánto gastaste en el mes y en qué.
                </li>
                <li className="flex gap-3">
                  <span aria-hidden>💳</span> Seguí tus tarjetas y cuotas sin sorpresas.
                </li>
              </ul>
            </div>
            <Button
              size="lg"
              className="w-full"
              onClick={terminar}
              disabled={actualizarMe.isPending}
            >
              {actualizarMe.isPending && <Loader2 className="animate-spin" />}
              Empezar
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
