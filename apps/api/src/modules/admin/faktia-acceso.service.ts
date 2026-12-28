import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { AccesoFaktia } from '@efe/shared/schemas';
import { AppException } from '../../common/errors/app.exception';
import { ConfigService } from '../../config/config.service';

/** Pantalla de Faktia a la que entra el admin (tiene que estar en la lista blanca de Faktia). */
const DESTINO = '/comprobantes';

/**
 * "Abrir Faktia" sin volver a loguearse: con la API key de EFE (que nunca llega al navegador)
 * pide a Faktia un token de un solo uso para el email del admin y devuelve la URL que lo canjea.
 * Si el email no existe en la empresa de EFE en Faktia, Faktia lo crea sin contraseña.
 */
@Injectable()
export class FaktiaAccesoService {
  private readonly logger = new Logger(FaktiaAccesoService.name);

  constructor(private readonly config: ConfigService) {}

  async enlace(email: string): Promise<AccesoFaktia> {
    const clave = this.config.get('FAKTIA_API_KEY');
    if (!clave) return { url: null };
    const base = this.config.get('FAKTIA_API_URL').replace(/\/+$/, '');

    let respuesta: Response;
    try {
      respuesta = await fetch(`${base}/v1/acceso/tokens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': clave },
        body: JSON.stringify({ email, destino: DESTINO }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (e) {
      this.logger.warn(`Faktia no respondió al pedir el acceso: ${(e as Error).message}`);
      throw this.noDisponible();
    }
    if (!respuesta.ok) {
      this.logger.warn(`Faktia rechazó el pedido de acceso: HTTP ${respuesta.status}`);
      throw this.noDisponible();
    }
    const cuerpo = (await respuesta.json().catch(() => null)) as { url?: unknown } | null;
    const url = typeof cuerpo?.url === 'string' ? cuerpo.url : '';
    if (!url.startsWith('https://')) throw this.noDisponible();
    return { url };
  }

  private noDisponible() {
    return new AppException(
      'FAKTIA_NO_DISPONIBLE',
      'No se pudo entrar a Faktia con tu usuario. Probá de nuevo o entrá con tu clave.',
      HttpStatus.BAD_GATEWAY,
    );
  }
}
