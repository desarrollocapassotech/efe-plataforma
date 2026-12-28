import { ConfigService } from '../../config/config.service';
import type { Env } from '../../config/env';
import { FaktiaAccesoService } from './faktia-acceso.service';

const servicio = (env: Partial<Env>) =>
  new FaktiaAccesoService(
    new ConfigService({ FAKTIA_API_URL: 'https://faktia.test/api/', ...env } as Env),
  );

describe('FaktiaAccesoService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sin clave no llama a Faktia y devuelve url null', async () => {
    const fetch = jest.spyOn(global, 'fetch');
    await expect(servicio({}).enlace('flor@efe.test')).resolves.toEqual({ url: null });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('pide el token con la clave en X-Api-Key y devuelve la url de Faktia', async () => {
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ url: 'https://app.faktia.com.ar/acceso?token=abc' }), {
        status: 201,
      }),
    );
    await expect(servicio({ FAKTIA_API_KEY: 'clave' }).enlace('flor@efe.test')).resolves.toEqual({
      url: 'https://app.faktia.com.ar/acceso?token=abc',
    });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://faktia.test/api/v1/acceso/tokens');
    expect((init!.headers as Record<string, string>)['X-Api-Key']).toBe('clave');
    expect(JSON.parse(init!.body as string)).toEqual({
      email: 'flor@efe.test',
      destino: '/comprobantes',
    });
  });

  it('si Faktia falla o no devuelve una url https, avisa con FAKTIA_NO_DISPONIBLE', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response('no', { status: 401 }));
    await expect(servicio({ FAKTIA_API_KEY: 'clave' }).enlace('a@b.c')).rejects.toMatchObject({
      code: 'FAKTIA_NO_DISPONIBLE',
    });
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ url: 'http://otro' }), { status: 201 }));
    await expect(servicio({ FAKTIA_API_KEY: 'clave' }).enlace('a@b.c')).rejects.toMatchObject({
      code: 'FAKTIA_NO_DISPONIBLE',
    });
  });
});
