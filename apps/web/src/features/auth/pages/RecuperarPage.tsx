import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth-context';
import { AlertaError, AlertaExito } from '../components/AlertaError';
import { AuthLayout } from '../components/AuthLayout';
import { BotonPrincipal } from '../components/BotonPrincipal';
import { Campo } from '../components/Campo';
import { mensajeErrorFirebase } from '../errores-firebase';
import { type RecuperarForm, RecuperarSchema } from '../schemas';

export function RecuperarPage() {
  const { recuperarPassword } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RecuperarForm>({ resolver: zodResolver(RecuperarSchema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setError(null);
    try {
      await recuperarPassword(email);
      setEnviadoA(email);
    } catch (e) {
      // Si el email no existe, Firebase no avisa (para no revelar cuentas): igual que éxito.
      const mensaje = mensajeErrorFirebase(e);
      if ((e as { code?: string }).code === 'auth/user-not-found') setEnviadoA(email);
      else setError(mensaje);
    }
  });

  return (
    <AuthLayout
      titulo="Recuperá tu contraseña"
      descripcion="Te mandamos un link para crear una nueva."
      pie={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Volver a ingresar
        </Link>
      }
    >
      {enviadoA ? (
        <div className="space-y-4 text-center">
          <span className="auth-pop mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/15">
            <MailCheck className="auth-flotar h-8 w-8 text-success" aria-hidden />
          </span>
          <AlertaExito>
            Si hay una cuenta con <strong>{enviadoA}</strong>, te llega un email con el link en unos
            minutos. Revisá también la carpeta de spam.
          </AlertaExito>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="auth-escalonado space-y-3 minimo:space-y-2" noValidate>
          {error && <AlertaError>{error}</AlertaError>}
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
          <BotonPrincipal cargando={isSubmitting}>Mandar link</BotonPrincipal>
        </form>
      )}
    </AuthLayout>
  );
}
