import { Module } from '@nestjs/common';
import { TasteController } from './taste.controller.js';
import { TasteService } from './taste.service.js';

/** Perfil de paladar. O serviço é exportado porque o cadastro grava o perfil junto com a conta. */
@Module({
  controllers: [TasteController],
  providers: [TasteService],
  exports: [TasteService],
})
export class TasteModule {}
