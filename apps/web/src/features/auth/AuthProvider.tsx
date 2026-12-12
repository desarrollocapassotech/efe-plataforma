import { useQueryClient } from '@tanstack/react-query';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '@/lib/firebase';
import { borrarMe } from '@/lib/me-guardado';
import { olvidarDispositivo } from '@/lib/push';
import { AuthContext, type AuthContextValue, type UsuarioAuth } from './auth-context';

const MARCA_REDIRECT = 'efe:loginRedirect';
const marcarRedirect = () => {
  try {
    sessionStorage.setItem(MARCA_REDIRECT, '1');
  } catch {
    // Sin storage no se puede mostrar el error del redirect; el login igual funciona.
  }
};
const leerMarcaRedirect = () => {
  try {
    return sessionStorage.getItem(MARCA_REDIRECT) === '1';
  } catch {
    return false;
  }
};
const borrarMarcaRedirect = () => {
  try {
    sessionStorage.removeItem(MARCA_REDIRECT);
  } catch {
    // Idem.
  }
};

/** Móvil = pantalla táctil chica: ahí el popup de Google anda mal y se usa redirect. */
function esMovil(): boolean {
  return window.matchMedia('(pointer: coarse) and (max-width: 768px)').matches;
}

export function AuthProvider({
  children,
  alIniciarSesion,
}: {
  children: ReactNode;
  /** Apenas se sabe que hay sesión (para precargar datos en paralelo). */
  alIniciarSesion?: (uid: string) => void;
}) {
  const queryClient = useQueryClient();
  const [usuario, setUsuario] = useState<UsuarioAuth | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorRedirect, setErrorRedirect] = useState<unknown>(null);
  const uidAnterior = useRef<string | null>(null);

  useEffect(() => {
    // Resultado de un login con Google por redirect (solo importa si falló). Solo si se
    // vuelve de uno: getRedirectResult levanta el iframe de Firebase y demora el arranque.
    if (leerMarcaRedirect()) {
      getRedirectResult(auth)
        .catch((error: unknown) => setErrorRedirect(error))
        .finally(borrarMarcaRedirect);
    }

    return onAuthStateChanged(auth, (u) => {
      // Si cambia el usuario (logout o login de otro), no puede quedar nada en cache.
      if (uidAnterior.current !== (u?.uid ?? null)) {
        queryClient.clear();
        if (!u) borrarMe();
        else alIniciarSesion?.(u.uid);
      }
      uidAnterior.current = u?.uid ?? null;
      setUsuario(u ? { uid: u.uid, email: u.email, emailVerificado: u.emailVerified } : null);
      setCargando(false);
    });
  }, [queryClient, alIniciarSesion]);

  const valor = useMemo<AuthContextValue>(
    () => ({
      usuario,
      cargando,
      errorRedirect,
      async loginEmail(email, password) {
        await signInWithEmailAndPassword(auth, email, password);
      },
      async loginGoogle() {
        const proveedor = new GoogleAuthProvider();
        proveedor.setCustomParameters({ prompt: 'select_account' });
        if (esMovil()) {
          marcarRedirect();
          await signInWithRedirect(auth, proveedor);
        } else await signInWithPopup(auth, proveedor);
      },
      async registrar(email, password) {
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        // La verificación la maneja Firebase; no bloquea el uso de la app.
        await sendEmailVerification(user).catch(() => undefined);
      },
      async recuperarPassword(email) {
        await sendPasswordResetEmail(auth, email);
      },
      async logout() {
        // Antes de salir (todavía con sesión): que este dispositivo no reciba más sus avisos.
        await olvidarDispositivo();
        await signOut(auth);
        queryClient.clear();
        borrarMe();
      },
    }),
    [usuario, cargando, errorRedirect, queryClient],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
