
import {
  Body,
  Controller,
  Post,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../auth/enums/role.enum.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TimingInterceptor } from '../common/timing.interceptor.js';

import { GenerateDescriptionDto } from './dto/generate-description.dto.js';
import { AiService } from './ai.service';

const AI_LIMIT = {
  default: { limit: 5, ttl: 60_000 },
};

@ApiBearerAuth()
@UseInterceptors(TimingInterceptor)
@UseGuards(RolesGuard)
@Roles(Role.ADMIN, Role.ORGANIZER)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('generate-description')
  @Throttle(AI_LIMIT)
  generateDescription(@Body() dto: GenerateDescriptionDto) {
    return this.aiService.generateDescription(dto);
  }
}
