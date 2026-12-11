import { QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useCallback, useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { precargarPublico, precargarSesion } from './precarga';
import { crearQueryClient } from './query-client';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => {
    const cliente = crearQueryClient();
    precargarPublico(cliente);
    return cliente;
  });
  const alIniciarSesion = useCallback(
    (uid: string) => precargarSesion(queryClient, uid),
    [queryClient],
  );
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider alIniciarSesion={alIniciarSesion}>
        {children}
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
