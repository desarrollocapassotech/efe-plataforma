import { Global, Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { crearEnviadorMail, EnviadorMail } from './enviador-mail';

@Global()
@Module({
  providers: [{ provide: EnviadorMail, inject: [ConfigService], useFactory: crearEnviadorMail }],
  exports: [EnviadorMail],
})
export class MailModule {}
