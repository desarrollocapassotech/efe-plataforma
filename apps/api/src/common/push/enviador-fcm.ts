import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import { ConfigService } from '../../config/config.service';
import { appDeFirebase } from '../auth/verificador-firebase';
import { EnviadorPush, type MensajePush, type ResultadoEnvio } from './enviador-push';

/** Firebase Cloud Messaging acepta hasta 500 tokens por envío. */
const POR_LOTE = 500;
/** Errores que significan que el token ya no sirve (se desinstaló o se revocó el permiso). */
const TOKEN_VENCIDO = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Envío con Firebase Cloud Messaging (proyecto efecapitaladmin, misma service account que
 * Auth). Mensajes solo de datos: los muestra el service worker de la web, igual en todos
 * los navegadores. Se carga con import() dinámico (ver crearEnviadorPush).
 */
export class EnviadorFcm extends EnviadorPush {
  private readonly messaging: Messaging;

  constructor(config: ConfigService) {
    super();
    this.messaging = getMessaging(appDeFirebase(config));
  }

  async enviar(tokens: string[], mensaje: MensajePush): Promise<ResultadoEnvio> {
    let enviados = 0;
    const invalidos: string[] = [];
    for (let i = 0; i < tokens.length; i += POR_LOTE) {
      const lote = tokens.slice(i, i + POR_LOTE);
      const r = await this.messaging.sendEachForMulticast({
        tokens: lote,
        data: { ...mensaje },
        // Si el celular está apagado, el recordatorio vale unas horas; después ya no tiene sentido.
        webpush: { headers: { Urgency: 'high', TTL: String(4 * 60 * 60) } },
      });
      enviados += r.successCount;
      r.responses.forEach((res, j) => {
        if (!res.success && res.error && TOKEN_VENCIDO.has(res.error.code))
          invalidos.push(lote[j]!);
      });
    }
    return { enviados, invalidos };
  }
}
