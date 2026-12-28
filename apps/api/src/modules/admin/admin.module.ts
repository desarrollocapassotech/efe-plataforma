import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { FaktiaAccesoService } from './faktia-acceso.service';

@Module({ controllers: [AdminController], providers: [AdminService, FaktiaAccesoService] })
export class AdminModule {}
