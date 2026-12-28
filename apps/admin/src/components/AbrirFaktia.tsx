import type { ReactNode } from 'react';
import { useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AccesoFaktia } from '@efe/shared/schemas';
import { Button } from '@/components/ui/button';
import { apiEfe } from '@/lib/api-efe';
import { FAKTIA_APP_URL } from '@/lib/faktia';

/**
 * Abre Faktia en otra pestaña, ya logueado con el usuario del admin: la API de EFE pide a
 * Faktia un enlace de un solo uso. Si no se puede (falta la clave o Faktia no responde),
 * abre Faktia igual, para entrar con usuario y clave.
 */
export function AbrirFaktia({ children }: { children: ReactNode }) {
  const [abriendo, setAbriendo] = useState(false);
  if (!FAKTIA_APP_URL) return null;
  const sinSesion = `${FAKTIA_APP_URL.replace(/\/+$/, '')}/comprobantes`;

  const abrir = async () => {
    // La pestaña se abre ya (con el clic) para que el navegador no la bloquee.
    const pestana = window.open('', '_blank');
    if (pestana) pestana.opener = null;
    setAbriendo(true);
    let url = sinSesion;
    try {
      const r = await apiEfe<AccesoFaktia>('/admin/faktia/acceso', { method: 'POST' });
      if (r.url) url = r.url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo entrar a Faktia con tu usuario.');
    } finally {
      setAbriendo(false);
    }
    if (pestana) pestana.location.href = url;
    else window.open(url, '_blank', 'noopener');
  };

  return (
    <Button variant="outline" size="sm" onClick={() => void abrir()} disabled={abriendo}>
      {abriendo ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <ExternalLink className="h-4 w-4" />
      )}
      {children}
    </Button>
  );
}
