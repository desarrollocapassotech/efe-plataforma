import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { TERMINOS_VERSION } from '@efe/shared/schemas';
import { guardarPreferencia, PREFERENCIA_TERMINOS } from '@/lib/preferencias';
import { useAuth } from '../auth-context';
import { AlertaError } from '../components/AlertaError';
import { AuthLayout } from '../components/AuthLayout';
import { BotonGoogle, Separador } from '../components/BotonGoogle';
import { BotonPrincipal } from '../components/BotonPrincipal';
import { Campo } from '../components/Campo';
import { MedidorClave } from '../components/MedidorClave';
import { mensajeErrorFirebase } from '../errores-firebase';
import { cn } from '@/lib/utils';
import { type RegistroForm, RegistroSchema } from '../schemas';

/**
 * Registro con checkbox obligatorio de términos y privacidad. La aceptación se registra en
 * la API (versión + fecha) apenas existe el usuario: ver PantallaTerminos.
 */
export function RegistroPage() {
  const { registrar, loginGoogle } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [conGoogle, setConGoogle] = useState(false);
  // Cambia en cada error: el aviso vuelve a temblar aunque el texto sea el mismo.
  const [intento, setIntento] = useState(0);
  const avisar = (mensaje: string | null) => {
    setError(mensaje);
    setIntento((n) => n + 1);
  };
  const {
    register,
    handleSubmit,
    getValues,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegistroForm>({
    resolver: zodResolver(RegistroSchema),
    defaultValues: { acepto: false },
  });
  const clave = useWatch({ control, name: 'password' }) ?? '';
  const confirmacion = useWatch({ control, name: 'confirmacion' }) ?? '';
  const coinciden = confirmacion.length > 0 && clave === confirmacion;
  const recordarAceptacion = () => guardarPreferencia(PREFERENCIA_TERMINOS, TERMINOS_VERSION);

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null);
    recordarAceptacion();
    try {
      await registrar(email, password);
    } catch (e) {
      avisar(mensajeErrorFirebase(e));
    }
  });

  const onGoogle = async () => {
    setError(null);
    if (!getValues('acepto')) {
      avisar('Para crear la cuenta tenés que aceptar los términos y la política de privacidad.');
      return;
    }
    recordarAceptacion();
    setConGoogle(true);
    try {
      await loginGoogle();
    } catch (e) {
      avisar(mensajeErrorFirebase(e));
    } finally {
      setConGoogle(false);
    }
  };

  return (
    <AuthLayout
      titulo="Crear cuenta"
      pie={
        <>
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Ingresá
          </Link>
        </>
      }
    >
      <div className="auth-escalonado">
        <BotonGoogle onClick={onGoogle} cargando={conGoogle} disabled={isSubmitting} />
        <Separador />
      </div>
      <form onSubmit={onSubmit} className="auth-escalonado space-y-3 minimo:space-y-2" noValidate>
        {error && <AlertaError key={intento}>{error}</AlertaError>}
        <Campo
          etiqueta="Email"
          icono={Mail}
          placeholder="tu@email.com"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Campo
          etiqueta="Contraseña"
          icono={Lock}
          type="password"
          autoComplete="new-password"
          extra={<MedidorClave clave={clave} />}
          error={errors.password?.message}
          {...register('password')}
        />
        <Campo
          etiqueta="Repetí la contraseña"
          icono={ShieldCheck}
          ok={coinciden}
          type="password"
          autoComplete="new-password"
          error={errors.confirmacion?.message}
          {...register('confirmacion')}
        />
        <div className="space-y-1">
          {/* Sin aceptar: la casilla se pone roja y tiembla (en pantallas mínimas el texto
              del error queda solo para lectores de pantalla y esto alcanza). */}
          <label
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border border-transparent bg-muted/60 px-3 py-2.5 text-sm transition hover:bg-muted minimo:py-1.5',
              errors.acepto && 'auth-temblar border-destructive bg-destructive/5',
            )}
          >
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 accent-primary"
              {...register('acepto')}
            />
            <span>
              Acepto los{' '}
              <Link to="/terminos" className="font-medium text-primary hover:underline">
                términos y condiciones
              </Link>{' '}
              y la{' '}
              <Link to="/privacidad" className="font-medium text-primary hover:underline">
                política de privacidad
              </Link>
              .
            </span>
          </label>
          {errors.acepto && (
            <p className="text-sm text-destructive minimo:sr-only" role="alert">
              {errors.acepto.message}
            </p>
          )}
        </div>
        <BotonPrincipal cargando={isSubmitting} disabled={conGoogle}>
          Crear cuenta
        </BotonPrincipal>
      </form>
    </AuthLayout>
  );
}
