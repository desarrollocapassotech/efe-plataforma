import { Logger } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';

/** Notificación que muestra el service worker de la web (`public/push-sw.js`). */
export interface MensajePush {
  titulo: string;
  cuerpo: string;
  /** Ruta de la web que se abre al tocarla ("/objetivos"). */
  url: string;
  /** Reemplaza a una notificación anterior con la misma etiqueta (no se apilan). */
  etiqueta: string;
}

export interface ResultadoEnvio {
  enviados: number;
  /** Tokens que el servicio dio por vencidos o inválidos: hay que borrarlos. */
  invalidos: string[];
}

/** Envío de notificaciones push a los dispositivos de un usuario. */
export abstract class EnviadorPush {
  abstract enviar(tokens: string[], mensaje: MensajePush): Promise<ResultadoEnvio>;
}

/** SOLO tests: registra los envíos en memoria. Los tokens que empiezan con "invalido" fallan. */
export class EnviadorPushDePrueba extends EnviadorPush {
  readonly enviados: { tokens: string[]; mensaje: MensajePush }[] = [];

  enviar(tokens: string[], mensaje: MensajePush): Promise<ResultadoEnvio> {
    const invalidos = tokens.filter((t) => t.startsWith('invalido'));
    const validos = tokens.filter((t) => !t.startsWith('invalido'));
    if (validos.length > 0) this.enviados.push({ tokens: validos, mensaje });
    return Promise.resolve({ enviados: validos.length, invalidos });
  }

  limpiar(): void {
    this.enviados.length = 0;
  }
}

/** Desarrollo sin service account de Firebase: solo deja el envío en el log. */
class EnviadorPushSoloLog extends EnviadorPush {
  private readonly logger = new Logger('EnviadorPush');

  enviar(tokens: string[], mensaje: MensajePush): Promise<ResultadoEnvio> {
    this.logger.log(`Push (no se envía) a ${tokens.length} dispositivos: ${mensaje.titulo}`);
    return Promise.resolve({ enviados: 0, invalidos: [] });
  }
}

export async function crearEnviadorPush(config: ConfigService): Promise<EnviadorPush> {
  if (config.esTest) return new EnviadorPushDePrueba();
  if (!config.get('FIREBASE_PRIVATE_KEY')) return new EnviadorPushSoloLog();
  // Como el verificador: firebase-admin solo se carga fuera de Jest.
  const { EnviadorFcm } = await import('./enviador-fcm.js');
  return new EnviadorFcm(config);
}
