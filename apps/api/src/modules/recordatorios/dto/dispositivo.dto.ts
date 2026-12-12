import { DispositivoPushSchema } from '@efe/shared/schemas';
import { createZodDto } from 'nestjs-zod';

export class DispositivoPushDto extends createZodDto(DispositivoPushSchema) {}
