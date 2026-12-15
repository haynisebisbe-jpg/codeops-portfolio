import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.type.js';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { events, sessions } from './events.data';
import type { Event, Session } from './interfaces/event.interface';
import { CreateEventDto } from './dto/create-event.dto';
import { FindEventsQueryDto } from './dto/find-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { UpdateSessionDto } from './dto/update-session.dto.js';
import { eventNotFound } from './events.errors.js';
import { EventAction, EventPolicy } from './policies/event.policy.js';
import {
  deletePoster,
  posterContentType,
  posterPath,
  savePoster,
} from './poster.storage';
import type { PosterUpload } from './poster.storage';

// Only these fields may be changed by an update. Fields such as id or
// organizerId are never copied, even if a caller passes them in.
const EVENT_EDITABLE_FIELDS = [
  'title',
  'description',
  'location',
  'eventDate',
  'category',
  'isPublished',
] as const;

const SESSION_EDITABLE_FIELDS = ['title', 'startsAt', 'endsAt', 'room'] as const;

function applyFields<T extends object, K extends keyof T>(
  target: T,
  source: Partial<T>,
  fields: readonly K[],
): void {
  for (const field of fields) {
    const value = source[field];
    if (value !== undefined) {
      target[field] = value as T[K];
    }
  }
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly policy: EventPolicy,
    private readonly users: UsersService,
    private readonly mail: MailService,
  ) {}

  findAll(actor: AuthUser, query: FindEventsQueryDto) {
    const {
      category,
      location,
      isPublished,
      sortBy = 'eventDate',
      order = 'asc',
      page = 1,
      limit = 5,
    } = query;

    let result = events.filter((event) => {
      // Hidden events (unpublished, not yours) never appear in the list.
      if (!this.policy.canView(actor, event)) return false;

      const matchesCategory =
        !category || event.category.toLowerCase() === category.toLowerCase();
      const matchesLocation =
        !location || event.location.toLowerCase().includes(location.toLowerCase());
      const matchesPublished =
        isPublished === undefined ||
        event.isPublished === (isPublished === 'true');

      return matchesCategory && matchesLocation && matchesPublished;
    });

    result = [...result].sort((a, b) => {
      const comparison =
        sortBy === 'title'
          ? a.title.localeCompare(b.title)
          : new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();

      return order === 'desc' ? -comparison : comparison;
    });

    const offset = (page - 1) * limit;
    const items = result.slice(offset, offset + limit);
    const total = result.length;

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  findUpcoming(actor: AuthUser): Event[] {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return events
      .filter(
        (event) =>
          this.policy.canView(actor, event) && new Date(event.eventDate) >= today,
      )
      .sort(
        (a, b) =>
          new Date(a.eventDate).getTime() -
          new Date(b.eventDate).getTime(),
      );
  }

  /**
   * Finds an event by id with NO visibility check. Only for code that makes
   * its own permission decision afterwards (update, delete, sessions, guards).
   * Anything that returns an event to a user must go through findOne().
   */
  getEvent(id: string): Event {
    const event = events.find((item) => item.id === id);
    if (!event) throw eventNotFound(id);
    return event;
  }

  /** Finds an event the user is allowed to see. Hidden events look like missing ones (404). */
  findOne(actor: AuthUser, id: string): Event {
    const event = this.getEvent(id);
    if (!this.policy.canView(actor, event)) throw eventNotFound(id);
    return event;
  }

  findSessions(actor: AuthUser, eventId: string): Session[] {
    this.findOne(actor, eventId);
    return sessions.filter((session) => session.eventId === eventId);
  }

  findSession(actor: AuthUser, eventId: string, sessionId: string): Session {
    const event = this.findOne(actor, eventId);
    return this.getSessionOf(event, sessionId);
  }

  // The session must belong to the event in the URL, otherwise it looks missing.
  private getSessionOf(event: Event, sessionId: string): Session {
    const session = sessions.find(
      (item) => item.id === sessionId && item.eventId === event.id,
    );

    if (!session) {
      throw new NotFoundException(
        `Session ${sessionId} not found for event ${event.id}`,
      );
    }

    return session;
  }

  create(actor: AuthUser, dto: CreateEventDto): Event {
    this.policy.authorize(actor, EventAction.CREATE);

    const newEvent: Event = {
      id: `evt-${Date.now()}`,
      organizerId: actor.id,
      title: dto.title,
      description: dto.description,
      location: dto.location,
      eventDate: dto.eventDate,
      category: dto.category,
      isPublished: dto.isPublished ?? false,
    };

    events.push(newEvent);
    return newEvent;
  }

  update(actor: AuthUser, id: string, dto: UpdateEventDto): Event {
    const event = this.getEvent(id);
    this.policy.authorize(actor, EventAction.UPDATE, event);

    applyFields(event, dto, EVENT_EDITABLE_FIELDS);

    this.notifyOrganizerIfEditedByAnother(actor, event);
    return event;
  }

  remove(actor: AuthUser, id: string): { message: string; id: string } {
    const event = this.getEvent(id);
    this.policy.authorize(actor, EventAction.DELETE, event);

    const index = events.findIndex((item) => item.id === id);
    events.splice(index, 1);

    for (let i = sessions.length - 1; i >= 0; i--) {
      if (sessions[i].eventId === id) sessions.splice(i, 1);
    }

    if (event.posterFile) void deletePoster(event.posterFile);

    return { message: 'Event deleted', id };
  }

  updateSession(
    actor: AuthUser,
    eventId: string,
    sessionId: string,
    dto: UpdateSessionDto,
  ): Session {
    // A session has no owner of its own: its owner is the owner of its event.
    const event = this.getEvent(eventId);
    this.policy.authorize(actor, EventAction.MANAGE_SESSIONS, event);

    const session = this.getSessionOf(event, sessionId);
    const startsAt = dto.startsAt ?? session.startsAt;
    const endsAt = dto.endsAt ?? session.endsAt;

    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      throw new BadRequestException(
        'Session end time must be after start time',
      );
    }

    applyFields(session, dto, SESSION_EDITABLE_FIELDS);
    return session;
  }

  // ---- Extra: event poster -------------------------------------------------

  /** Stores a poster, but only after the policy says this user may change the event. */
  async uploadPoster(
    actor: AuthUser,
    id: string,
    file: PosterUpload | undefined,
  ): Promise<{ id: string; posterFile: string }> {
    const event = this.getEvent(id);
    this.policy.authorize(actor, EventAction.UPDATE, event);

    if (!file) {
      throw new BadRequestException('Send an image in the "file" form field');
    }

    const storedName = await savePoster(file);
    const oldPoster = event.posterFile;
    event.posterFile = storedName;

    if (oldPoster) await deletePoster(oldPoster);

    return { id: event.id, posterFile: storedName };
  }

  /** Where the poster file is, for a user who is allowed to see the event. */
  getPoster(actor: AuthUser, id: string): { path: string; contentType: string } {
    const event = this.findOne(actor, id);

    if (!event.posterFile) {
      throw new NotFoundException(`Event "${id}" has no poster`);
    }

    return {
      path: posterPath(event.posterFile),
      contentType: posterContentType(event.posterFile),
    };
  }

  // ---- Extra: email ----------------------------------------------------------

  // Runs after the change is saved. It never throws and is never awaited, so
  // a mail problem cannot undo an update or change the HTTP response.
  private notifyOrganizerIfEditedByAnother(actor: AuthUser, event: Event): void {
    if (event.organizerId === undefined || event.organizerId === actor.id) return;
    void this.sendEventUpdatedEmail(event.organizerId, event.title);
  }

  private async sendEventUpdatedEmail(
    organizerId: number,
    title: string,
  ): Promise<void> {
    try {
      const organizer = await this.users.findById(organizerId);
      if (!organizer) return;
      await this.mail.sendEventUpdated(organizer.email, title);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`Could not send the event update email: ${reason}`);
    }
  }
}
