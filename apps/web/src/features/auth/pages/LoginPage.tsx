import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth-context';
import { AlertaError } from '../components/AlertaError';
import { AuthLayout } from '../components/AuthLayout';
import { BotonGoogle, Separador } from '../components/BotonGoogle';
import { BotonPrincipal } from '../components/BotonPrincipal';
import { Campo } from '../components/Campo';
import { mensajeErrorFirebase } from '../errores-firebase';
import { type LoginForm, LoginSchema } from '../schemas';

export function LoginPage() {
  const { loginEmail, loginGoogle, errorRedirect } = useAuth();
  const [error, setError] = useState<string | null>(
    errorRedirect ? mensajeErrorFirebase(errorRedirect) : null,
  );
  const [conGoogle, setConGoogle] = useState(false);
  // Cambia en cada error: el aviso vuelve a temblar aunque el texto sea el mismo.
  const [intento, setIntento] = useState(0);
  const fallar = (e: unknown) => {
    setError(mensajeErrorFirebase(e));
    setIntento((n) => n + 1);
  };
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(LoginSchema) });

  // Al loguearse, PublicOnly redirige solo: acá no hace falta navegar.
  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null);
    try {
      await loginEmail(email, password);
    } catch (e) {
      fallar(e);
    }
  });

  const onGoogle = async () => {
    setError(null);
    setConGoogle(true);
    try {
      await loginGoogle();
    } catch (e) {
      fallar(e);
    } finally {
      setConGoogle(false);
    }
  };

  return (
    <AuthLayout
      titulo="Ingresar"
      pie={
        <>
          ¿No tenés cuenta?{' '}
          <Link to="/registro" className="font-medium text-primary hover:underline">
            Creá una gratis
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="-mt-1 text-right">
          <Link to="/recuperar" className="text-sm text-primary hover:underline">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <BotonPrincipal cargando={isSubmitting} disabled={conGoogle}>
          Ingresar
        </BotonPrincipal>
      </form>
    </AuthLayout>
  );
}
