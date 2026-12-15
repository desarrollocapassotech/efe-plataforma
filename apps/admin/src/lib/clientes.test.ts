import { describe, expect, it } from 'vitest';
import { documentoSoloDe, impactoEliminacion } from './clientes';

describe('impactoEliminacion', () => {
  const messages = [{ clientId: 'a' }, { clientId: 'a' }, { clientId: 'b' }];
  const documents = [
    { visibility: 'selected' as const, clientIds: ['a'] },
    { visibility: 'selected' as const, clientIds: ['a', 'b'] },
    { visibility: 'all' as const, clientIds: ['a', 'b'] },
    { visibility: 'all' as const, clientIds: ['a'] },
    { visibility: 'selected' as const, clientIds: ['b'] },
  ];

  it('cuenta sus mensajes y separa documentos propios de compartidos', () => {
    expect(impactoEliminacion('a', messages, documents)).toEqual({
      mensajes: 2,
      documentosQueSeBorran: 1,
      documentosCompartidos: 3,
    });
  });

  it('un cliente sin nada relacionado no borra nada más', () => {
    expect(impactoEliminacion('z', messages, documents)).toEqual({
      mensajes: 0,
      documentosQueSeBorran: 0,
      documentosCompartidos: 0,
    });
  });

  it('los documentos para todos nunca se borran, aunque hoy solo lo tengan a él', () => {
    expect(documentoSoloDe('a', { visibility: 'all', clientIds: ['a'] })).toBe(false);
    expect(documentoSoloDe('a', { visibility: 'selected', clientIds: ['a'] })).toBe(true);
  });
});
