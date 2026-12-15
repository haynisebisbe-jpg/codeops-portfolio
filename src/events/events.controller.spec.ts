import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { EventPolicy } from './policies/event.policy.js';

describe('EventsController', () => {
  let controller: EventsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EventsController],
      providers: [
        EventsService,
        EventPolicy,
        // The service needs these two. Simple stand-ins are enough here.
        { provide: UsersService, useValue: {} },
        { provide: MailService, useValue: {} },
      ],
    }).compile();

    controller = module.get<EventsController>(EventsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
