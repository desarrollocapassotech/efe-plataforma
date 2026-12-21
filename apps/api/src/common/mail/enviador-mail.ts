import { HttpStatus, Logger } from '@nestjs/common';
import { AppException } from '../errors/app.exception';
import { ConfigService } from '../../config/config.service';

export interface Mail {
  para: string;
  asunto: string;
  /** Versión en texto plano (la leen los clientes de mail que no muestran HTML). */
  texto: string;
  html: string;
}

/** Envío de mails transaccionales (avisos a los admins). */
export abstract class EnviadorMail {
  /** true si el mail salió; false si no hay proveedor configurado (solo queda en el log). */
  abstract enviar(mail: Mail): Promise<boolean>;
}

/** SOLO tests: guarda los mails en memoria. */
export class EnviadorMailDePrueba extends EnviadorMail {
  readonly enviados: Mail[] = [];

  enviar(mail: Mail): Promise<boolean> {
    this.enviados.push(mail);
    return Promise.resolve(true);
  }

  limpiar(): void {
    this.enviados.length = 0;
  }
}

/** Sin RESEND_API_KEY: no se manda nada, solo queda en el log. */
class EnviadorMailSoloLog extends EnviadorMail {
  private readonly logger = new Logger('EnviadorMail');

  enviar(mail: Mail): Promise<boolean> {
    this.logger.log(`Mail (no se envía, falta RESEND_API_KEY) a ${mail.para}: ${mail.asunto}`);
    return Promise.resolve(false);
  }
}

/**
 * Resend (resend.com) por su API HTTP, con el fetch de Node: no suma dependencias. El
 * remitente tiene que ser de un dominio verificado en Resend (MAIL_REMITENTE).
 */
export class EnviadorResend extends EnviadorMail {
  constructor(
    private readonly apiKey: string,
    private readonly remitente: string,
    private readonly hacerFetch: typeof fetch = fetch,
  ) {
    super();
  }

  async enviar(mail: Mail): Promise<boolean> {
    const r = await this.hacerFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.remitente,
        to: [mail.para],
        subject: mail.asunto,
        text: mail.texto,
        html: mail.html,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) {
      const detalle = (await r.text().catch(() => '')).slice(0, 300);
      throw new AppException(
        'MAIL_NO_ENVIADO',
        `Resend respondió ${r.status}: ${detalle}`,
        HttpStatus.BAD_GATEWAY,
      );
    }
    return true;
  }
}

export function crearEnviadorMail(config: ConfigService): EnviadorMail {
  if (config.esTest) return new EnviadorMailDePrueba();
  const apiKey = config.get('RESEND_API_KEY');
  if (!apiKey) return new EnviadorMailSoloLog();
  return new EnviadorResend(apiKey, config.get('MAIL_REMITENTE'));
}
