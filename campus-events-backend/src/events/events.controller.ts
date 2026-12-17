
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { createReadStream } from 'node:fs';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthUser } from '../auth/auth-user.type.js';
import { Role } from '../auth/enums/role.enum.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TimingInterceptor } from '../common/timing.interceptor.js';

import { CreateEventDto } from './dto/create-event.dto';
import { FindEventsQueryDto } from './dto/find-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { UpdateSessionDto } from './dto/update-session.dto.js';
import { EventsService } from './events.service';
import { ALLOWED_POSTER_TYPES, MAX_POSTER_BYTES } from './poster.storage';
import type { PosterUpload } from './poster.storage';

const WRITE_LIMIT = { default: { limit: 30, ttl: 60_000 } };
const UPLOAD_LIMIT = { default: { limit: 10, ttl: 60_000 } };

const posterUploadOptions = {
  limits: { fileSize: MAX_POSTER_BYTES },
  fileFilter: (
    _req: unknown,
    file: { mimetype: string },
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (ALLOWED_POSTER_TYPES.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(
        new BadRequestException('Only JPEG and PNG images are allowed'),
        false,
      );
    }
  },
};

@UseInterceptors(TimingInterceptor)
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('upcoming')
  findUpcoming(@CurrentUser() user: AuthUser) {
    return this.eventsService.findUpcoming(user);
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: FindEventsQueryDto,
  ) {
    return this.eventsService.findAll(user, query);
  }

  @Public()
  @Get('example/page')
  demonstrateParseIntPipe(
    @Query('page', ParseIntPipe) page: number,
  ) {
    return {
      message: 'ParseIntPipe is working',
      page,
    };
  }

  @Get(':id/sessions/:sessionId')
  findSession(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.eventsService.findSession(user, id, sessionId);
  }

  @Get(':id/sessions')
  findSessions(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.eventsService.findSessions(user, id);
  }

  @Get(':id/poster')
  getPoster(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const { path, contentType } = this.eventsService.getPoster(user, id);
    return new StreamableFile(createReadStream(path), {
      type: contentType,
    });
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.eventsService.findOne(user, id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ORGANIZER)
  @Throttle(WRITE_LIMIT)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreateEventDto) {
    return this.eventsService.create(user, body);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ORGANIZER)
  @Throttle(UPLOAD_LIMIT)
  @UseInterceptors(FileInterceptor('file', posterUploadOptions))
  @Post(':id/poster')
  uploadPoster(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFile() file: PosterUpload | undefined,
  ) {
    return this.eventsService.uploadPoster(user, id, file);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ORGANIZER)
  @Throttle(WRITE_LIMIT)
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateEventDto,
  ) {
    return this.eventsService.update(user, id, body);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ORGANIZER)
  @Throttle(WRITE_LIMIT)
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.eventsService.remove(user, id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.ORGANIZER)
  @Throttle(WRITE_LIMIT)
  @Patch(':id/sessions/:sessionId')
  updateSession(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
    @Body() body: UpdateSessionDto,
  ) {
    return this.eventsService.updateSession(user, id, sessionId, body);
  }
}
