import { Injectable, Logger } from '@nestjs/common';
import { hoy, sumarDias } from '@efe/shared/fechas';
import { pagosProximos } from '@efe/shared/renta-fija';
import { decimalAString } from '../../common/money/serializar-decimales';
import { fechaADb, fechaDeDb } from '../../common/fechas';
import { EnviadorMail } from '../../common/mail/enviador-mail';
import { PrismaService } from '../../prisma/prisma.service';
import { mailPagosON } from './avisos-pagos.textos';

/** Cuántos días para adelante mira el aviso (hoy incluido). */
export const DIAS_AVISO_PAGOS = 7;

export interface ResultadoAvisoPagos {
  pagos: number;
  admins: number;
  enviados: number;
}

/**
 * Aviso por mail a los admins con los pagos de renta y amortización de las ONs publicadas
 * en los próximos días (job `avisos-ons`, días hábiles a la mañana). Si no hay pagos, no
 * manda nada. `ahora` se puede inyectar para tests.
 */
@Injectable()
export class AvisosPagosService {
  private readonly logger = new Logger(AvisosPagosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: EnviadorMail,
  ) {}

  async avisar(ahora = new Date()): Promise<ResultadoAvisoPagos> {
    const desde = hoy(undefined, ahora);
    const hasta = sumarDias(desde, DIAS_AVISO_PAGOS);
    const ons = await this.prisma.obligacionNegociable.findMany({
      where: {
        publicada: true,
        fechaVencimiento: { gte: fechaADb(desde) },
        flujos: { some: { fecha: { gte: fechaADb(desde), lte: fechaADb(hasta) } } },
      },
      include: {
        emisor: { select: { nombre: true } },
        flujos: { where: { fecha: { gte: fechaADb(desde), lte: fechaADb(hasta) } } },
      },
    });
    const nombres = new Map(ons.map((o) => [o.ticker, o.nombre]));
    const pagos = pagosProximos(
      ons.map((o) => ({
        ticker: o.ticker,
        emisor: o.emisor.nombre,
        flujos: o.flujos.map((f) => ({
          fecha: fechaDeDb(f.fecha),
          interes: decimalAString(f.interes),
          amortizacion: decimalAString(f.amortizacion),
        })),
      })),
      desde,
      DIAS_AVISO_PAGOS,
    ).map((p) => ({ ...p, nombre: nombres.get(p.ticker) ?? p.ticker }));

    const admins = await this.prisma.usuario.findMany({
      where: { rol: 'ADMIN', eliminadoEn: null },
      select: { email: true, nombre: true },
    });
    if (pagos.length === 0) return { pagos: 0, admins: admins.length, enviados: 0 };

    let enviados = 0;
    for (const a of admins) {
      const { asunto, texto, html } = mailPagosON(pagos, desde, hasta, a.nombre);
      try {
        if (await this.mail.enviar({ para: a.email, asunto, texto, html })) enviados++;
      } catch (error) {
        // Que un mail rebotado no corte el envío a los demás admins.
        this.logger.error(`No salió el aviso de pagos a ${a.email}: ${(error as Error).message}`);
      }
    }
    return { pagos: pagos.length, admins: admins.length, enviados };
  }
}
