import { EnviadorResend } from './enviador-mail';

const MAIL = { para: 'flor@example.com', asunto: 'Pagos', texto: 'hola', html: '<p>hola</p>' };

describe('EnviadorResend', () => {
  it('manda el mail a la API de Resend con la clave y el remitente', async () => {
    const llamadas: [string, RequestInit][] = [];
    const fetchFalso = ((url: string, init: RequestInit) => {
      llamadas.push([url, init]);
      return Promise.resolve(new Response('{"id":"1"}', { status: 200 }));
    }) as unknown as typeof fetch;
    const enviador = new EnviadorResend('re_clave', 'EFE <avisos@efe.test>', fetchFalso);

    await expect(enviador.enviar(MAIL)).resolves.toBe(true);
    const [url, init] = llamadas[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_clave');
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'EFE <avisos@efe.test>',
      to: ['flor@example.com'],
      subject: 'Pagos',
      text: 'hola',
      html: '<p>hola</p>',
    });
  });

  it('si Resend rechaza el envío, falla con MAIL_NO_ENVIADO', async () => {
    const fetchFalso = (() =>
      Promise.resolve(
        new Response('dominio sin verificar', { status: 403 }),
      )) as unknown as typeof fetch;
    const enviador = new EnviadorResend('re_clave', 'EFE <avisos@efe.test>', fetchFalso);
    await expect(enviador.enviar(MAIL)).rejects.toMatchObject({ code: 'MAIL_NO_ENVIADO' });
  });
});
