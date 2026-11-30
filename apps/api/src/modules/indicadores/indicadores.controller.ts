import { Body, Controller, Get, Param, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CorregirIndicadorSchema,
  HistoricoIndicadorSchema,
  HistoricoQuerySchema,
  IndicadorAdminSchema,
  ListarIndicadoresAdminQuerySchema,
  PanelIndicadoresSchema,
  type HistoricoIndicador,
  type IndicadorAdmin,
  type PanelIndicadores,
} from '@efe/shared/schemas';
import type { Request } from 'express';
import { createZodDto } from 'nestjs-zod';
import { CurrentUser, Public, Roles } from '../../common/auth/decoradores';
import type { UsuarioActual } from '../../common/auth/usuario-actual';
import { IndicadoresService } from './indicadores.service';

class PanelIndicadoresDto extends createZodDto(PanelIndicadoresSchema) {}
class HistoricoQueryDto extends createZodDto(HistoricoQuerySchema) {}
class HistoricoIndicadorDto extends createZodDto(HistoricoIndicadorSchema) {}
class CorregirIndicadorDto extends createZodDto(CorregirIndicadorSchema) {}
class ListarIndicadoresAdminQueryDto extends createZodDto(ListarIndicadoresAdminQuerySchema) {}
class IndicadorAdminDto extends createZodDto(IndicadorAdminSchema) {}

/** Públicos: funcionan sin login (la web los muestra también en /indicadores sin sesión). */
@ApiTags('indicadores')
@Public()
@Controller('indicadores')
export class IndicadoresController {
  constructor(private readonly indicadores: IndicadoresService) {}

  /** Dólares (oficial, MEP, CCL), brecha, inflación del último mes y acumulada del año. */
  @Get()
  @ApiOkResponse({ type: PanelIndicadoresDto })
  panel(): Promise<PanelIndicadores> {
    return this.indicadores.panel();
  }

  @Get(':codigo/historico')
  @ApiOkResponse({ type: HistoricoIndicadorDto })
  historico(
    @Param('codigo') codigo: string,
    @Query() query: HistoricoQueryDto,
  ): Promise<HistoricoIndicador> {
    return this.indicadores.historico(codigo, query);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/indicadores')
export class AdminIndicadoresController {
  constructor(private readonly indicadores: IndicadoresService) {}

  @Get()
  @ApiOkResponse({ type: [IndicadorAdminDto] })
  listar(@Query() query: ListarIndicadoresAdminQueryDto): Promise<IndicadorAdmin[]> {
    return this.indicadores.listarAdmin(query);
  }

  /** Corrige (o carga) el valor de un día. Queda auditado y la ingesta no lo pisa. */
  @Put()
  @ApiOkResponse({ type: IndicadorAdminDto })
  corregir(
    @CurrentUser() usuario: UsuarioActual,
    @Body() datos: CorregirIndicadorDto,
    @Req() req: Request,
  ): Promise<IndicadorAdmin> {
    return this.indicadores.corregir(datos, usuario.id, req.ip);
  }
}
