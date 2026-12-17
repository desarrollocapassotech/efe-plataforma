import { beforeEach, describe, expect, it, vi } from 'vitest';

// Firestore: solo mensajes y documentos (sin datos en estos tests).
vi.mock('@/lib/firebase', () => ({ db: {}, storage: {}, auth: {} }));
vi.mock('firebase/storage', () => ({
  deleteObject: vi.fn(async () => {}),
  getDownloadURL: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
}));
const deleteDoc = vi.fn(async () => {});
vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(async () => ({ id: 'm1' })),
  arrayRemove: vi.fn(),
  collection: vi.fn(() => ({})),
  deleteDoc: (...a: unknown[]) => deleteDoc(...(a as [])),
  doc: vi.fn(() => ({})),
  getDocs: vi.fn(async () => ({ docs: [], empty: true })),
  onSnapshot: vi.fn((_q: unknown, cb: (s: { docs: [] }) => void) => {
    cb({ docs: [] });
    return () => {};
  }),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(),
  Timestamp: class {},
  updateDoc: vi.fn(async () => {}),
  where: vi.fn(),
  writeBatch: vi.fn(() => ({ delete: vi.fn(), update: vi.fn(), commit: vi.fn(async () => {}) })),
}));
vi.mock('@/lib/notifications', () => ({ notificationService: {} }));

interface Llamada {
  ruta: string;
  method: string;
  body?: unknown;
}
const llamadas: Llamada[] = [];
const brokers = [
  {
    id: 'b1',
    faktiaReferencia: 'broker:b1',
    nombre: 'BMB',
    email: null,
    telefono: null,
    notas: null,
    fiscal: null,
    clientes: 0,
  },
  {
    id: 'b2',
    faktiaReferencia: 'broker:b2',
    nombre: 'IOL',
    email: null,
    telefono: null,
    notas: null,
    fiscal: null,
    clientes: 1,
  },
  {
    id: 'b3',
    faktiaReferencia: 'broker:b3',
    nombre: 'Balanz',
    email: null,
    telefono: null,
    notas: null,
    fiscal: null,
    clientes: 0,
  },
];
const clienteApi = (id: string) => ({
  id,
  faktiaReferencia: id,
  nombre: 'Ana',
  apellido: 'Pérez',
  email: null,
  telefono: null,
  perfilInversor: 'MODERADO',
  objetivos: null,
  horizonteInversion: null,
  fiscal: null,
  notas: [],
  ultimoContacto: null,
  deshabilitadoEn: null,
  motivoDeshabilitacion: null,
  creadoEn: '2026-02-10T12:00:00.000Z',
  brokers: [{ id: 'b2', nombre: 'IOL' }],
  usuario: null,
  suscripcion: null,
});

vi.mock('@/lib/api-efe', () => ({
  query: (p: Record<string, string>) => `?${new URLSearchParams(p)}`,
  apiEfe: vi.fn(async (ruta: string, o: { method?: string; body?: unknown } = {}) => {
    const method = o.method ?? 'GET';
    llamadas.push({ ruta: ruta.replace('/api/v1/admin/asesoramiento', ''), method, body: o.body });
    if (method === 'GET' && ruta.includes('/clientes')) return [clienteApi('fs1')];
    if (method === 'GET' && ruta.endsWith('/brokers')) return brokers;
    if (method === 'GET') return [];
    if (method === 'POST' && ruta.endsWith('/brokers'))
      return { ...brokers[0], id: 'nuevo', faktiaReferencia: 'broker:nuevo', nombre: 'Cocos' };
    if (method === 'POST' && ruta.endsWith('/clientes')) return clienteApi('cuid1');
    return null;
  }),
}));

const { useDataStore } = await import('./dataStore');
const store = () => useDataStore.getState();
const espera = () => new Promise((r) => setTimeout(r, 0));

describe('dataStore contra la API', () => {
  beforeEach(async () => {
    store().stopDataListeners();
    store().startDataListeners();
    await vi.waitFor(() => expect(store().isLoading).toBe(false));
    await espera();
    llamadas.length = 0;
  });

  it('carga clientes (todos, también deshabilitados), brokers, planes y servicios', () => {
    expect(store().clients.map((c) => [c.id, c.faktiaReferencia, c.brokers])).toEqual([
      ['fs1', 'fs1', ['IOL']],
    ]);
    expect(store().brokers.map((b) => b.faktiaReferencia)).toEqual([
      'broker:b1',
      'broker:b2',
      'broker:b3',
    ]);
    expect(store().errorAsesoramiento).toBeNull();
  });

  it('alta: crea el broker que falta, el cliente con ids de brokers y su suscripción', async () => {
    await store().addClient({
      firstName: 'Beto',
      lastName: 'Gómez',
      email: '',
      phone: '',
      investorProfile: 'conservador' as never,
      objectives: '',
      investmentHorizon: '',
      brokers: ['IOL', 'Cocos'],
      suscripcion: { desde: '2026-12', historial: [{ monto: 15000, desde: '2026-12' }] },
      notes: [],
      lastContact: new Date('2026-12-17T10:00:00Z'),
    });
    const escrituras = llamadas.filter((l) => l.method !== 'GET');
    expect(escrituras.map((l) => `${l.method} ${l.ruta}`)).toEqual([
      'POST /brokers',
      'POST /clientes',
      'PUT /clientes/cuid1/suscripcion',
    ]);
    expect(escrituras[0]!.body).toMatchObject({ nombre: 'Cocos' });
    expect(escrituras[1]!.body).toMatchObject({
      nombre: 'Beto',
      email: null,
      perfilInversor: 'CONSERVADOR',
      brokerIds: ['b2', 'nuevo'],
      ultimoContacto: '2026-12-17T10:00:00.000Z',
    });
    expect(escrituras[2]!.body).toEqual({
      planId: null,
      desde: '2026-12',
      hasta: null,
      historial: [{ monto: '15000.00', desde: '2026-12' }],
    });
  });

  it('edición: no toca la suscripción si no tenía ni tiene; quitarla la borra', async () => {
    await store().updateClient('fs1', { phone: '343', suscripcion: undefined });
    expect(llamadas.filter((l) => l.method !== 'GET').map((l) => `${l.method} ${l.ruta}`)).toEqual([
      'PATCH /clientes/fs1',
    ]);

    useDataStore.setState({
      clients: store().clients.map((c) => ({
        ...c,
        suscripcion: { desde: '2026-01', historial: [{ monto: 1, desde: '2026-01' }] },
      })),
    });
    llamadas.length = 0;
    await store().updateClient('fs1', { suscripcion: undefined });
    expect(llamadas.filter((l) => l.method !== 'GET').map((l) => `${l.method} ${l.ruta}`)).toEqual([
      'DELETE /clientes/fs1/suscripcion',
    ]);
  });

  it('deshabilitar da de baja la suscripción solo si el diálogo lo pide', async () => {
    await store().deshabilitarCliente('fs1', { motivo: ' se fue ', suscripcionHasta: '2026-12' });
    await store().deshabilitarCliente('fs1', { suscripcionHasta: null });
    expect(llamadas.filter((l) => l.method === 'POST').map((l) => l.body)).toEqual([
      { motivo: 'se fue', darDeBajaSuscripcion: true },
      { motivo: undefined, darDeBajaSuscripcion: false },
    ]);
  });

  it('eliminar: borra en la API y la copia vieja de Firestore', async () => {
    deleteDoc.mockClear();
    await store().eliminarCliente('fs1');
    expect(llamadas.some((l) => l.method === 'DELETE' && l.ruta === '/clientes/fs1')).toBe(true);
    expect(deleteDoc).toHaveBeenCalledTimes(1);
  });
});
