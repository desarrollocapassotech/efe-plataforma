import {
  ChevronRight,
  Landmark,
  LineChart,
  LogOut,
  MessageSquareText,
  Newspaper,
  Repeat,
  Tags,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { ComentarioPanel } from '@/features/comentarios/ComentarioPanel';
import { MOSTRAR_INVERSIONES } from '@/lib/secciones';
import { useMe } from '../hooks';

const NOMBRE_PLAN = { FREE: 'Gratis', PREMIUM: 'Premium', ASESORAMIENTO: 'Asesoramiento' } as const;

type Opcion = { ruta: string; titulo: string; detalle: string; icono: LucideIcon };

// Informes y ONs solo en desarrollo y QA (ver lib/secciones.ts).
const INVERSIONES: Opcion[] = [
  {
    ruta: '/mas/informes',
    titulo: 'Informes',
    detalle: 'Análisis de EFE sobre economía y mercados',
    icono: Newspaper,
  },
  {
    ruta: '/mas/ons',
    titulo: 'Obligaciones negociables',
    detalle: 'Rendimiento, pagos y comparación de bonos de empresas',
    icono: Landmark,
  },
];

const OPCIONES: Opcion[] = [
  ...(MOSTRAR_INVERSIONES ? INVERSIONES : []),
  {
    ruta: '/mas/categorias',
    titulo: 'Categorías',
    detalle: 'De ingresos y de egresos',
    icono: Tags,
  },
  {
    ruta: '/mas/recurrentes',
    titulo: 'Ingresos y egresos fijos',
    detalle: 'Se cargan solos cada mes',
    icono: Repeat,
  },
  {
    ruta: '/indicadores',
    titulo: 'Datos económicos',
    detalle: 'Cotizaciones del día',
    icono: LineChart,
  },
];

// "Más": lo que no se usa todos los días.
export function MasPage() {
  const { logout } = useAuth();
  const { data: me } = useMe();
  const [comentando, setComentando] = useState(false);

  return (
    <Pagina titulo="Más" volverA="/">
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {OPCIONES.map(({ ruta, titulo, detalle, icono: Icono }) => (
          <li key={ruta}>
            <Link
              to={ruta}
              className="flex items-center gap-4 px-4 py-4 transition hover:bg-accent"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icono className="h-5 w-5" />
              </span>
              <span className="flex-1">
                <span className="block font-medium">{titulo}</span>
                <span className="block text-sm text-muted-foreground">{detalle}</span>
              </span>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>

      <Link to="/mas/perfil" className="block rounded-lg border bg-card transition hover:bg-accent">
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <div className="min-w-0 space-y-1">
            <p className="eyebrow">Tu perfil</p>
            <p className="truncate font-medium">{me?.nombre ?? me?.email}</p>
            {me?.nombre && <p className="truncate text-sm text-muted-foreground">{me.email}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {me && (
              <span className="rounded-md bg-gold/10 px-2 py-1 text-xs font-semibold uppercase tracking-wider text-foreground">
                {NOMBRE_PLAN[me.plan]}
              </span>
            )}
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => setComentando(true)}
        className="flex w-full items-center gap-4 rounded-lg border bg-card px-4 py-4 text-left transition hover:bg-accent"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold/10 text-foreground">
          <MessageSquareText className="h-5 w-5" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">Dejar un comentario</span>
          <span className="block text-sm text-muted-foreground">Dudas y sugerencias</span>
        </span>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </button>
      <ComentarioPanel abierto={comentando} onCerrar={() => setComentando(false)} />
      <Button variant="outline" className="w-full" onClick={() => void logout()}>
        <LogOut />
        Salir
      </Button>
    </Pagina>
  );
}
