import { Logger } from '@nestjs/common';
import type { ProveedorIndicadores, ValorIndicador } from './tipos';

/** Usa la fuente principal y, si falla, la de respaldo (loguea la falla de la principal). */
export class ProveedorConRespaldo implements ProveedorIndicadores {
  private readonly logger = new Logger(ProveedorConRespaldo.name);
  readonly nombre: string;

  constructor(
    private readonly principal: ProveedorIndicadores,
    private readonly respaldo: ProveedorIndicadores,
  ) {
    this.nombre = `${principal.nombre} (respaldo: ${respaldo.nombre})`;
  }

  async obtener(): Promise<ValorIndicador[]> {
    try {
      return await this.principal.obtener();
    } catch (error) {
      this.logger.warn(
        `Falló ${this.principal.nombre}, se usa ${this.respaldo.nombre}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return this.respaldo.obtener();
    }
  }
}
