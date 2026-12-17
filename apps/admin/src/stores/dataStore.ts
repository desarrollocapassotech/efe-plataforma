import { create } from 'zustand';
import {
  addDoc,
  arrayRemove,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { apiAsesoramiento, brokerApi, camposClienteApi } from '@/lib/asesoramiento';
import { db, storage } from '@/lib/firebase';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  Activity,
  Broker,
  Client,
  Document,
  Message,
  Notification,
  Plan,
  Servicio,
  Suscripcion,
} from '@/types';
import { notificationService } from '@/lib/notifications';
import { documentoSoloDe } from '@/lib/clientes';
import {
  DEFAULT_BROKERS,
  canonicalBrokerName,
  normalizeBrokerList,
  sameBroker,
} from '@/lib/brokers';

const toDate = (value: unknown): Date => {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
};

interface AddDocumentInput {
  name: string;
  description: string;
  type: Document['type'];
  visibility: Document['visibility'];
  clientIds: string[];
  file: File;
}

/**
 * Mensajes y documentos siguen en Firestore (tiempo real). Clientes, brokers, planes y servicios
 * vienen de la API de la plataforma (Postgres, PLAN 11.3): se cargan al entrar, al volver a la
 * pestaña y después de cada cambio.
 */
const collectionKeys = ['asesoramiento', 'messages', 'documents'] as const;
type CollectionKey = (typeof collectionKeys)[number];

export type BrokerInput = Omit<Broker, 'id' | 'faktiaReferencia'>;
export type ClientInput = Omit<Client, 'id' | 'createdAt' | 'faktiaReferencia'>;

interface DataStore {
  clients: Client[];
  brokers: Broker[];
  planes: Plan[];
  servicios: Servicio[];
  messages: Message[];
  documents: Document[];
  activities: Activity[];
  notifications: Notification[];
  isLoading: boolean;
  /** Error al leer clientes, brokers, planes o servicios de la API (null si cargó bien). */
  errorAsesoramiento: string | null;

  startDataListeners: () => void;
  stopDataListeners: () => void;
  /** Vuelve a leer clientes, brokers, planes y servicios de la API. */
  recargarAsesoramiento: () => Promise<void>;
  ensureBrokerExists: (name: string) => Promise<void>;

  addBroker: (broker: BrokerInput) => Promise<void>;
  /** Si cambia el nombre, se actualiza también en los clientes que lo usan. */
  updateBroker: (id: string, broker: BrokerInput) => Promise<void>;
  /** Falla si algún cliente lo tiene asignado. */
  deleteBroker: (id: string) => Promise<void>;

  addPlan: (plan: Omit<Plan, 'id'>) => Promise<void>;
  renamePlan: (id: string, nombre: string) => Promise<void>;
  /** Falla si algún cliente lo tiene asignado. */
  deletePlan: (id: string) => Promise<void>;
  /** Cambia el precio del plan y, a los clientes indicados, les aplica el nuevo monto desde el mes en curso. */
  actualizarPrecioPlan: (planId: string, precio: number, clientIds: string[]) => Promise<void>;
  /** Guarda la suscripción de varios clientes (asignación masiva de plan). */
  guardarSuscripciones: (
    cambios: { clientId: string; suscripcion: Suscripcion }[],
  ) => Promise<void>;

  addServicio: (servicio: Omit<Servicio, 'id'>) => Promise<void>;
  updateServicio: (id: string, servicio: Omit<Servicio, 'id'>) => Promise<void>;
  deleteServicio: (id: string) => Promise<void>;

  addClient: (client: ClientInput) => Promise<void>;
  updateClient: (id: string, updates: Partial<Client>) => Promise<void>;
  /**
   * Baja lógica (los clientes no se eliminan): marca `deshabilitadoEn` y, si se indica `suscripcionHasta`,
   * da de baja la suscripción con ese último mes facturado. No borra mensajes, documentos ni actividades.
   */
  deshabilitarCliente: (
    id: string,
    opciones: { motivo?: string; suscripcionHasta?: string | null },
  ) => Promise<void>;
  /** Vuelve a habilitar un cliente. La suscripción no se reactiva sola: se edita desde la columna Plan. */
  habilitarCliente: (id: string) => Promise<void>;
  /**
   * Eliminación definitiva: borra el cliente, sus mensajes y los documentos compartidos solo con él
   * (con su archivo); de los compartidos con otros solo lo quita. No se puede deshacer.
   * Las facturas quedan en Faktia. El cliente se borra al final: si algo falla antes, sigue existiendo.
   */
  eliminarCliente: (id: string) => Promise<void>;

  addMessage: (message: Omit<Message, 'id'>) => Promise<void>;
  updateMessageStatus: (id: string, status: Message['status']) => Promise<void>;
  markMessageAsRead: (id: string) => Promise<void>;
  markClientMessagesAsRead: (clientId: string) => Promise<void>;

  addDocument: (document: AddDocumentInput) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;

  addActivity: (activity: Omit<Activity, 'id'>) => void;

  markNotificationAsRead: (id: string) => void;
  addNotification: (notification: Omit<Notification, 'id'>) => void;
}

export const useDataStore = create<DataStore>((set, get) => {
  let messagesUnsubscribe: Unsubscribe | null = null;
  let documentsUnsubscribe: Unsubscribe | null = null;
  let activo = false;
  let defaultBrokersEnsured = false;
  let cargaEnCurso: Promise<void> | null = null;

  const collectionsLoaded: Record<CollectionKey, boolean> = {
    asesoramiento: false,
    messages: false,
    documents: false,
  };

  const resetLoadingState = () => {
    for (const key of collectionKeys) {
      collectionsLoaded[key] = false;
    }
    set({ isLoading: true });
  };

  const markCollectionAsLoaded = (collection: CollectionKey) => {
    if (collectionsLoaded[collection]) {
      return;
    }

    collectionsLoaded[collection] = true;

    const allCollectionsLoaded = collectionKeys.every((key) => collectionsLoaded[key]);

    if (allCollectionsLoaded) {
      set({ isLoading: false });
    }
  };

  /** Lee todo de la API. Si ya hay una lectura en curso, espera esa y lee de nuevo. */
  const cargarAsesoramiento = async (): Promise<void> => {
    if (cargaEnCurso) await cargaEnCurso.catch(() => undefined);
    const carga = (async () => {
      try {
        const [clients, brokers, planes, servicios] = await Promise.all([
          apiAsesoramiento.clientes(),
          apiAsesoramiento.brokers(),
          apiAsesoramiento.planes(),
          apiAsesoramiento.servicios(),
        ]);
        if (!activo) return;
        clients.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        planes.sort((a, b) => a.precio - b.precio);
        set({ clients, brokers, planes, servicios, errorAsesoramiento: null });
      } catch (error) {
        console.error('No se pudieron leer clientes, brokers, planes y servicios', error);
        if (activo) {
          set({
            errorAsesoramiento:
              error instanceof Error ? error.message : 'No se pudieron leer los clientes.',
          });
        }
        throw error;
      } finally {
        if (activo) markCollectionAsLoaded('asesoramiento');
      }
    })();
    cargaEnCurso = carga;
    try {
      await carga;
    } finally {
      if (cargaEnCurso === carga) cargaEnCurso = null;
    }
  };

  /** Después de un cambio: relee y no hace fallar la operación si la relectura falla. */
  const refrescar = () => cargarAsesoramiento().catch(() => undefined);

  const alVolverALaPestana = () => {
    if (document.visibilityState === 'visible') void refrescar();
  };

  /** Los brokers base (BMB, IOL, Balanz) tienen que existir; se crean una sola vez si faltan. */
  const asegurarBrokersBase = async () => {
    if (defaultBrokersEnsured) return;
    defaultBrokersEnsured = true;
    const faltan = DEFAULT_BROKERS.filter(
      (name) => !get().brokers.some((b) => sameBroker(b.name, name)),
    );
    if (faltan.length === 0) return;
    await Promise.all(
      faltan.map((name) =>
        apiAsesoramiento.crearBroker(brokerApi({ name })).catch((error) => {
          console.error('No se pudo crear el broker base', name, error);
        }),
      ),
    );
    await refrescar();
  };

  /** Ids de los brokers por nombre; crea en la API los que todavía no existen. */
  const idsDeBrokers = async (nombres: string[]): Promise<string[]> => {
    const lista = normalizeBrokerList(
      nombres,
      get().brokers.map((b) => b.name),
    );
    const ids: string[] = [];
    let creados = false;
    for (const nombre of lista) {
      const existente = get().brokers.find((b) => sameBroker(b.name, nombre));
      if (existente) {
        ids.push(existente.id);
        continue;
      }
      const nuevo = await apiAsesoramiento.crearBroker(brokerApi({ name: nombre }));
      set((state) => ({ brokers: [...state.brokers, nuevo] }));
      ids.push(nuevo.id);
      creados = true;
    }
    if (creados) void refrescar();
    return ids;
  };

  return {
    clients: [],
    brokers: [],
    planes: [],
    servicios: [],
    messages: [],
    documents: [],
    activities: [],
    notifications: [],
    isLoading: false,
    errorAsesoramiento: null,

    startDataListeners: () => {
      const shouldResetLoading = !activo || !messagesUnsubscribe || !documentsUnsubscribe;

      if (shouldResetLoading) {
        resetLoadingState();
      }

      if (!activo) {
        activo = true;
        document.addEventListener('visibilitychange', alVolverALaPestana);
        cargarAsesoramiento()
          .then(asegurarBrokersBase)
          .catch(() => undefined);
      }

      if (!messagesUnsubscribe) {
        const messagesQuery = query(collection(db, 'messages'), orderBy('timestamp', 'desc'));

        messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
          const messages = snapshot.docs
            .map((docSnapshot) => {
              const data = docSnapshot.data();
              const read =
                typeof data.read === 'boolean'
                  ? data.read
                  : typeof data.read === 'boolean'
                    ? data.read
                    : Boolean(data.isFromAdvisor);

              return {
                id: docSnapshot.id,
                clientId: data.clientId ?? '',
                content: data.content ?? '',
                timestamp: toDate(data.timestamp),
                isFromAdvisor: Boolean(data.isFromAdvisor),
                status: (data.status ?? 'pendiente') as Message['status'],
                read: read,
              } satisfies Message;
            })
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

          set({ messages });
          markCollectionAsLoaded('messages');
        });
      }

      if (!documentsUnsubscribe) {
        const documentsQuery = query(collection(db, 'documents'), orderBy('uploadDate', 'desc'));

        documentsUnsubscribe = onSnapshot(documentsQuery, (snapshot) => {
          const documents = snapshot.docs.map((docSnapshot) => {
            const data = docSnapshot.data();
            const rawClientIds = Array.isArray(data.clientIds)
              ? (data.clientIds as unknown[]).filter(
                  (clientId): clientId is string => typeof clientId === 'string',
                )
              : [];
            const normalizedClientIds = Array.from(new Set(rawClientIds));

            return {
              id: docSnapshot.id,
              name: data.name ?? '',
              description: data.description ?? '',
              type: (data.type ?? 'informe_mercado') as Document['type'],
              uploadDate: toDate(data.uploadDate),
              size: typeof data.size === 'number' ? data.size : 0,
              fileUrl: data.fileUrl ?? '',
              storagePath: data.storagePath ?? '',
              visibility: (data.visibility ?? 'all') as Document['visibility'],
              clientIds: normalizedClientIds,
            } satisfies Document;
          });

          set({ documents });
          markCollectionAsLoaded('documents');
        });
      }
    },

    stopDataListeners: () => {
      if (activo) {
        activo = false;
        document.removeEventListener('visibilitychange', alVolverALaPestana);
      }
      if (messagesUnsubscribe) {
        messagesUnsubscribe();
        messagesUnsubscribe = null;
      }
      if (documentsUnsubscribe) {
        documentsUnsubscribe();
        documentsUnsubscribe = null;
      }

      set({
        clients: [],
        brokers: [],
        planes: [],
        servicios: [],
        messages: [],
        documents: [],
        activities: [],
        notifications: [],
        isLoading: false,
        errorAsesoramiento: null,
      });
    },

    recargarAsesoramiento: () => cargarAsesoramiento(),

    ensureBrokerExists: async (name: string) => {
      if (canonicalBrokerName(name)) await idsDeBrokers([name]);
    },

    addBroker: async (broker) => {
      const name = canonicalBrokerName(
        broker.name,
        get().brokers.map((b) => b.name),
      );
      if (!name) throw new Error('El nombre es obligatorio');
      if (get().brokers.some((b) => sameBroker(b.name, name))) {
        throw new Error('Ya existe un broker con ese nombre');
      }
      await apiAsesoramiento.crearBroker(brokerApi({ ...broker, name }));
      await refrescar();
    },

    updateBroker: async (id, broker) => {
      const actual = get().brokers.find((b) => b.id === id);
      if (!actual) throw new Error('El broker ya no existe');
      const name = broker.name.trim().replace(/\s+/g, ' ');
      if (!name) throw new Error('El nombre es obligatorio');
      if (get().brokers.some((b) => b.id !== id && sameBroker(b.name, name))) {
        throw new Error('Ya existe un broker con ese nombre');
      }
      // Los clientes apuntan al broker por id: un cambio de nombre se ve en todos al releer.
      await apiAsesoramiento.actualizarBroker(id, brokerApi({ ...broker, name }));
      await refrescar();
    },

    deleteBroker: async (id) => {
      const broker = get().brokers.find((b) => b.id === id);
      if (!broker) return;
      const enUso = get().clients.filter((c) =>
        c.brokers.some((b) => sameBroker(b, broker.name)),
      ).length;
      if (enUso > 0) {
        throw new Error(
          `Lo ${enUso === 1 ? 'usa 1 cliente' : `usan ${enUso} clientes`}: quitalo de sus fichas antes de eliminarlo`,
        );
      }
      await apiAsesoramiento.borrarBroker(id);
      await refrescar();
    },

    addPlan: async ({ nombre, precio }) => {
      await apiAsesoramiento.crearPlan(nombre, precio);
      await refrescar();
    },

    renamePlan: async (id, nombre) => {
      await apiAsesoramiento.renombrarPlan(id, nombre);
      await refrescar();
    },

    deletePlan: async (id) => {
      const enUso = get().clients.filter((c) => c.suscripcion?.planId === id).length;
      if (enUso > 0) {
        throw new Error(
          `Lo ${enUso === 1 ? 'tiene 1 cliente' : `tienen ${enUso} clientes`}: cambiales el plan antes de eliminarlo`,
        );
      }
      await apiAsesoramiento.borrarPlan(id);
      await refrescar();
    },

    actualizarPrecioPlan: async (planId, precio, clientIds) => {
      // La API cambia el precio y, a los clientes indicados, les aplica el nuevo monto desde el mes en curso.
      const ids = get()
        .clients.filter((c) => clientIds.includes(c.id) && c.suscripcion)
        .map((c) => c.id);
      await apiAsesoramiento.actualizarPrecioPlan(planId, precio, ids);
      await refrescar();
    },

    guardarSuscripciones: async (cambios) => {
      const resultados = await Promise.allSettled(
        cambios.map(({ clientId, suscripcion }) =>
          apiAsesoramiento.guardarSuscripcion(clientId, suscripcion),
        ),
      );
      await refrescar();
      const fallidos = resultados.filter((r) => r.status === 'rejected').length;
      if (fallidos > 0) {
        throw new Error(
          fallidos === cambios.length
            ? 'No se pudo guardar ninguna suscripción'
            : `No se pudieron guardar ${fallidos} de ${cambios.length} suscripciones`,
        );
      }
    },

    addServicio: async ({ nombre, precio }) => {
      await apiAsesoramiento.crearServicio(nombre, precio);
      await refrescar();
    },

    updateServicio: async (id, { nombre, precio }) => {
      await apiAsesoramiento.actualizarServicio(id, nombre, precio);
      await refrescar();
    },

    deleteServicio: async (id) => {
      await apiAsesoramiento.borrarServicio(id);
      await refrescar();
    },

    addClient: async (clientData) => {
      const brokerIds = await idsDeBrokers(clientData.brokers);
      const {
        nombre = '',
        apellido = '',
        ...campos
      } = camposClienteApi({
        ...clientData,
        notes: Array.isArray(clientData.notes) ? clientData.notes : [],
        lastContact: clientData.lastContact ?? new Date(),
      });
      const creado = await apiAsesoramiento.crearCliente({
        nombre,
        apellido,
        ...campos,
        brokerIds,
      });
      if (clientData.suscripcion) {
        await apiAsesoramiento.guardarSuscripcion(creado.id, clientData.suscripcion);
      }
      await refrescar();

      get().addActivity({
        clientId: creado.id,
        type: 'nota',
        title: 'Cliente creado',
        description: `Nuevo cliente: ${clientData.firstName} ${clientData.lastName}`,
        timestamp: new Date(),
      });
    },

    updateClient: async (id, updates) => {
      const brokerIds = Array.isArray(updates.brokers)
        ? await idsDeBrokers(updates.brokers)
        : undefined;
      const campos = {
        ...camposClienteApi(updates),
        ...(brokerIds ? { brokerIds } : {}),
      };
      // El formulario manda siempre `suscripcion`: si no tenía ni tiene, no hay nada que quitar.
      const actual = get().clients.find((c) => c.id === id);
      const cambiaSuscripcion =
        'suscripcion' in updates && Boolean(updates.suscripcion || actual?.suscripcion);

      if (Object.keys(campos).length === 0 && !cambiaSuscripcion) {
        return;
      }
      if (Object.keys(campos).length > 0) {
        await apiAsesoramiento.actualizarCliente(id, campos);
      }
      if (cambiaSuscripcion) {
        await apiAsesoramiento.guardarSuscripcion(id, updates.suscripcion);
      }
      await refrescar();
    },

    deshabilitarCliente: async (id, { motivo, suscripcionHasta }) => {
      const motivoLimpio = motivo?.trim() || undefined;
      // La API da de baja la suscripción con el mismo último mes que muestra el diálogo (periodoBajaHoy).
      await apiAsesoramiento.deshabilitarCliente(id, {
        motivo: motivoLimpio,
        darDeBajaSuscripcion: Boolean(suscripcionHasta),
      });
      await refrescar();
      get().addActivity({
        clientId: id,
        type: 'nota',
        title: 'Cliente deshabilitado',
        description: motivoLimpio ?? 'Sin motivo indicado',
        timestamp: new Date(),
      });
    },

    habilitarCliente: async (id) => {
      await apiAsesoramiento.habilitarCliente(id);
      await refrescar();
      get().addActivity({
        clientId: id,
        type: 'nota',
        title: 'Cliente habilitado',
        description: 'Se volvió a habilitar el cliente',
        timestamp: new Date(),
      });
    },

    eliminarCliente: async (id) => {
      const LOTE = 450; // límite de Firestore: 500 operaciones por batch

      const mensajes = await getDocs(
        query(collection(db, 'messages'), where('clientId', '==', id)),
      );
      for (let i = 0; i < mensajes.docs.length; i += LOTE) {
        const batch = writeBatch(db);
        mensajes.docs.slice(i, i + LOTE).forEach((m) => batch.delete(m.ref));
        await batch.commit();
      }

      const documentos = await getDocs(
        query(collection(db, 'documents'), where('clientIds', 'array-contains', id)),
      );
      const archivosABorrar: string[] = [];
      for (let i = 0; i < documentos.docs.length; i += LOTE) {
        const batch = writeBatch(db);
        documentos.docs.slice(i, i + LOTE).forEach((d) => {
          const data = d.data();
          const clientIds = Array.isArray(data.clientIds) ? (data.clientIds as string[]) : [];
          const visibility = data.visibility === 'all' ? 'all' : 'selected';
          if (documentoSoloDe(id, { visibility, clientIds })) {
            batch.delete(d.ref);
            if (typeof data.storagePath === 'string') archivosABorrar.push(data.storagePath);
          } else {
            batch.update(d.ref, { clientIds: arrayRemove(id) });
          }
        });
        await batch.commit();
      }
      // El archivo se borra después del doc: si falla, queda huérfano en Storage pero nadie lo ve
      await Promise.all(
        archivosABorrar.map((path) => deleteObject(ref(storage, path)).catch(() => undefined)),
      );

      await apiAsesoramiento.eliminarCliente(id);
      // Copia vieja del cliente en Firestore (de antes de la migración): se borra si existe.
      await deleteDoc(doc(db, 'clients', id)).catch(() => undefined);

      set((state) => ({
        clients: state.clients.filter((c) => c.id !== id),
        messages: state.messages.filter((m) => m.clientId !== id),
        documents: state.documents
          .filter((d) => !documentoSoloDe(id, d))
          .map((d) =>
            d.clientIds.includes(id) ? { ...d, clientIds: d.clientIds.filter((c) => c !== id) } : d,
          ),
        activities: state.activities.filter((a) => a.clientId !== id),
        notifications: state.notifications.filter((n) => n.clientId !== id),
      }));
    },

    addMessage: async (messageData) => {
      await addDoc(collection(db, 'messages'), {
        clientId: messageData.clientId,
        content: messageData.content,
        timestamp: messageData.timestamp
          ? Timestamp.fromDate(new Date(messageData.timestamp))
          : serverTimestamp(),
        isFromAdvisor: messageData.isFromAdvisor,
        status: messageData.status ?? 'pendiente',
        read: false,
      });

      await apiAsesoramiento
        .actualizarCliente(messageData.clientId, { ultimoContacto: new Date().toISOString() })
        .then(refrescar)
        .catch((error) => console.error('No se pudo actualizar el último contacto', error));

      get().addActivity({
        clientId: messageData.clientId,
        type: 'mensaje',
        title: messageData.isFromAdvisor ? 'Mensaje enviado' : 'Mensaje recibido',
        description: messageData.content.substring(0, 50) + '...',
        timestamp: messageData.timestamp ?? new Date(),
      });

      if (!messageData.isFromAdvisor) {
        const client = get().clients.find((c) => c.id === messageData.clientId);
        if (client) {
          // Agregar notificación interna
          get().addNotification({
            title: `Nuevo mensaje de ${client.firstName} ${client.lastName}`,
            message: messageData.content.substring(0, 100),
            timestamp: messageData.timestamp ?? new Date(),
            read: false,
            type: 'mensaje',
            clientId: client.id,
          });

          // Mostrar notificación push del navegador
          notificationService
            .showMessageNotification(
              `${client.firstName} ${client.lastName}`,
              messageData.content,
              client.id,
            )
            .catch((error) => {
              console.warn('No se pudo mostrar la notificación push:', error);
            });
        }
      }
    },

    updateMessageStatus: async (id, status) => {
      await updateDoc(doc(db, 'messages', id), { status });
    },

    markMessageAsRead: async (id) => {
      await updateDoc(doc(db, 'messages', id), { read: true });
    },

    markClientMessagesAsRead: async (clientId) => {
      const messagesQuery = query(
        collection(db, 'messages'),
        where('clientId', '==', clientId),
        where('isFromAdvisor', '==', false),
      );

      const snapshot = await getDocs(messagesQuery);
      if (snapshot.empty) {
        return;
      }

      const unseenMessages = snapshot.docs.filter((messageDoc) => {
        const data = messageDoc.data();
        const read =
          typeof data.read === 'boolean'
            ? data.read
            : typeof data.read === 'boolean'
              ? data.read
              : false;

        return !read;
      });

      if (unseenMessages.length === 0) {
        return;
      }

      const batch = writeBatch(db);
      unseenMessages.forEach((messageDoc) => {
        batch.update(messageDoc.ref, { read: true });
      });
      await batch.commit();
    },

    addDocument: async (documentData) => {
      const allClientIds = get().clients.map((client) => client.id);

      const normalizedClientIds = Array.from(
        new Set(documentData.visibility === 'selected' ? documentData.clientIds : allClientIds),
      );

      const uploadDate = new Date();
      const storagePath = `reports/${Date.now()}-${documentData.file.name}`;
      const storageRef = ref(storage, storagePath);

      await uploadBytes(storageRef, documentData.file);
      const fileUrl = await getDownloadURL(storageRef);

      try {
        const docRef = await addDoc(collection(db, 'documents'), {
          name: documentData.name.trim(),
          description: documentData.description.trim(),
          type: documentData.type,
          size: documentData.file.size,
          visibility: documentData.visibility,
          clientIds: normalizedClientIds,
          fileUrl,
          storagePath,
          uploadDate: serverTimestamp(),
        });

        const newDocument: Document = {
          id: docRef.id,
          name: documentData.name.trim(),
          description: documentData.description.trim(),
          type: documentData.type,
          uploadDate,
          size: documentData.file.size,
          fileUrl,
          storagePath,
          visibility: documentData.visibility,
          clientIds: normalizedClientIds,
        };

        set((state) => ({
          documents: [...state.documents.filter((doc) => doc.id !== newDocument.id), newDocument],
        }));

        const targetClients =
          newDocument.clientIds.length > 0
            ? get().clients.filter((client) => newDocument.clientIds.includes(client.id))
            : get().clients;

        targetClients.forEach((client) => {
          get().addActivity({
            clientId: client.id,
            type: 'documento',
            title: 'Documento subido',
            description: newDocument.name,
            timestamp: uploadDate,
          });

          get().addNotification({
            title: `Nuevo informe: ${newDocument.name}`,
            message: newDocument.description,
            timestamp: uploadDate,
            read: false,
            type: 'informe',
            clientId: client.id,
          });

          // Mostrar notificación push del navegador para documentos
          notificationService
            .showDocumentNotification(newDocument.name, newDocument.description)
            .catch((error) => {
              console.warn('No se pudo mostrar la notificación push de documento:', error);
            });
        });
      } catch (error) {
        await deleteObject(storageRef).catch(() => undefined);
        throw error;
      }
    },

    deleteDocument: async (id) => {
      const existingDocument = get().documents.find((doc) => doc.id === id);

      await deleteDoc(doc(db, 'documents', id));

      if (existingDocument?.storagePath) {
        await deleteObject(ref(storage, existingDocument.storagePath)).catch(() => undefined);
      }

      set((state) => ({
        documents: state.documents.filter((doc) => doc.id !== id),
      }));
    },

    addActivity: (activityData) => {
      const newActivity: Activity = {
        ...activityData,
        id: Math.random().toString(36).substr(2, 9),
      };
      set((state) => ({ activities: [...state.activities, newActivity] }));
    },

    markNotificationAsRead: (id) => {
      set((state) => ({
        notifications: state.notifications.map((notif) =>
          notif.id === id ? { ...notif, read: true } : notif,
        ),
      }));
    },

    addNotification: (notificationData) => {
      const newNotification: Notification = {
        ...notificationData,
        id: Math.random().toString(36).substr(2, 9),
      };
      set((state) => ({
        notifications: [...state.notifications, newNotification],
      }));
    },
  };
});
