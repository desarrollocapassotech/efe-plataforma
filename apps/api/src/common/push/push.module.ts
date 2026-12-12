import { Global, Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { crearEnviadorPush, EnviadorPush } from './enviador-push';

@Global()
@Module({
  providers: [{ provide: EnviadorPush, inject: [ConfigService], useFactory: crearEnviadorPush }],
  exports: [EnviadorPush],
})
export class PushModule {}
