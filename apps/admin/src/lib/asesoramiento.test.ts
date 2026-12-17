import type { ClienteAsesoramiento } from '@efe/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  brokerApi,
  brokerDeApi,
  camposClienteApi,
  clienteDeApi,
  planDeApi,
  suscripcionApi,
} from './asesoramiento';

const deApi: ClienteAsesoramiento = {
  id: 'fs123',
  faktiaReferencia: 'fs123',
  nombre: 'Ana',
  apellido: 'Pérez',
  email: null,
  telefono: '343 400',
  perfilInversor: 'AGRESIVO',
  objetivos: null,
  horizonteInversion: '5 años',
  fiscal: { tipoDocumento: 'CUIT', numeroDocumento: '20123456789', condicionIva: 'MONOTRIBUTO' },
  notas: [{ texto: 'hola', fecha: '2026-03-01T12:00:00.000Z' }],
  ultimoContacto: null,
  deshabilitadoEn: null,
  motivoDeshabilitacion: null,
  creadoEn: '2026-02-10T12:00:00.000Z',
  brokers: [{ id: 'b1', nombre: 'IOL' }],
  usuario: null,
  suscripcion: {
    planId: 'p1',
    desde: '2026-06',
    hasta: null,
    historial: [
      { monto: '15000.00', desde: '2026-06' },
      { monto: '18000.50', desde: '2026-10' },
    ],
    plan: { id: 'p1', nombre: 'Básico' },
    montoActual: '18000.50',
    activa: true,
    atrasado: false,
  },
};

describe('asesoramiento: API ↔ admin', () => {
  it('cliente de la API a la forma del admin', () => {
    const c = clienteDeApi(deApi);
    expect(c).toMatchObject({
      id: 'fs123',
      faktiaReferencia: 'fs123',
      firstName: 'Ana',
      email: '',
      phone: '343 400',
      investorProfile: 'Agresivo',
      objectives: '',
      brokers: ['IOL'],
      notes: [{ text: 'hola', date: '2026-03-01T12:00:00.000Z' }],
      deshabilitadoEn: null,
      suscripcion: {
        planId: 'p1',
        desde: '2026-06',
        hasta: null,
        historial: [
          { monto: 15000, desde: '2026-06' },
          { monto: 18000.5, desde: '2026-10' },
        ],
      },
    });
    // Sin último contacto: se usa la fecha de alta (como hacía con Firestore)
    expect(c.lastContact.toISOString()).toBe('2026-02-10T12:00:00.000Z');
    expect(clienteDeApi({ ...deApi, perfilInversor: null, suscripcion: null })).toMatchObject({
      investorProfile: 'Moderado',
      suscripcion: undefined,
    });
  });

  it('campos del formulario a la API: solo lo que viene, vacíos a null, perfil en minúsculas', () => {
    expect(camposClienteApi({ notes: [] })).toEqual({ notas: [] });
    expect(
      camposClienteApi({
        firstName: ' Ana ',
        email: '',
        phone: ' 343 ',
        investorProfile: 'moderado' as never,
        fiscal: undefined,
        notes: [
          { text: '  ', date: '2026-01-01T00:00:00.000Z' },
          { text: 'nota', date: '2026-03-01T12:00:00.000Z' },
        ],
        lastContact: new Date('2026-12-01T10:00:00Z'),
      }),
    ).toEqual({
      nombre: 'Ana',
      email: null,
      telefono: '343',
      perfilInversor: 'MODERADO',
      fiscal: null,
      notas: [{ texto: 'nota', fecha: '2026-03-01T12:00:00.000Z' }],
      ultimoContacto: '2026-12-01T10:00:00.000Z',
    });
  });

  it('suscripción y montos con dos decimales', () => {
    expect(
      suscripcionApi({ desde: '2026-06', historial: [{ monto: 15000, desde: '2026-06' }] }),
    ).toEqual({
      planId: null,
      desde: '2026-06',
      hasta: null,
      historial: [{ monto: '15000.00', desde: '2026-06' }],
    });
    expect(planDeApi({ id: 'p1', nombre: 'Básico', precio: '15000.50', clientes: 3 })).toEqual({
      id: 'p1',
      nombre: 'Básico',
      precio: 15000.5,
    });
  });

  it('brokers: la referencia de Faktia viene de la API', () => {
    expect(
      brokerDeApi({
        id: 'b1',
        faktiaReferencia: 'broker:b1',
        nombre: 'IOL',
        email: null,
        telefono: null,
        notas: 'x',
        fiscal: null,
        clientes: 2,
      }),
    ).toEqual({
      id: 'b1',
      faktiaReferencia: 'broker:b1',
      name: 'IOL',
      email: undefined,
      phone: undefined,
      notes: 'x',
      fiscal: undefined,
    });
    expect(brokerApi({ name: '  Banco   X ', email: '' })).toEqual({
      nombre: 'Banco X',
      email: null,
      telefono: null,
      notas: null,
      fiscal: null,
    });
  });
});
