import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/auth/auth-context', () => ({ useAuth: () => ({ logout: vi.fn() }) }));
vi.mock('../hooks', () => ({ useMe: () => ({ data: undefined }) }));
vi.mock('@/features/comentarios/ComentarioPanel', () => ({ ComentarioPanel: () => null }));

async function montar(mostrar: boolean) {
  vi.resetModules();
  vi.doMock('@/lib/secciones', () => ({ MOSTRAR_INVERSIONES: mostrar, ES_QA: mostrar }));
  const { MasPage } = await import('./MasPage');
  render(
    <MemoryRouter>
      <MasPage />
    </MemoryRouter>,
  );
}

afterEach(() => vi.doUnmock('@/lib/secciones'));

describe('MasPage', () => {
  it('en producción no ofrece Informes ni ONs', async () => {
    await montar(false);
    expect(screen.getByText('Categorías')).toBeInTheDocument();
    expect(screen.queryByText('Informes')).not.toBeInTheDocument();
    expect(screen.queryByText('Obligaciones negociables')).not.toBeInTheDocument();
  });

  it('en QA y desarrollo los ofrece', async () => {
    await montar(true);
    expect(screen.getByText('Informes')).toBeInTheDocument();
    expect(screen.getByText('Obligaciones negociables')).toBeInTheDocument();
  });
});
