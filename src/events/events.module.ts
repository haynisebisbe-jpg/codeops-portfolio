
import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { EventPolicyGuard } from './guards/event-policy.guard.js';
import { EventPolicy } from './policies/event.policy.js';
import { EventsGateway } from './gateways/events.gateway.js';

@Module({
  imports: [UsersModule, MailModule],
  controllers: [EventsController],
  providers: [
    EventsService,
    EventsGateway,
    EventPolicy,
    EventPolicyGuard,
    RolesGuard,
  ],
  exports: [EventsService, EventPolicy, EventPolicyGuard],
})
export class EventsModule {}
