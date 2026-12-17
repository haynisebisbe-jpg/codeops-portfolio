import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../auth/auth-user.type.js';
import { Role } from '../../auth/enums/role.enum.js';
import { eventNotFound } from '../events.errors.js';
import type { Event } from '../interfaces/event.interface.js';

export enum EventAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  MANAGE_SESSIONS = 'manage_sessions',
}

@Injectable()
export class EventPolicy {
  /**
   * Can this user change (update, delete, manage sessions of) this event?
   * ADMIN: any event. ORGANIZER: only events they own. Everyone else: no.
   * The owner is always compared using the id from the verified token.
   */
  canManage(user: AuthUser, event: Event): boolean {
    if (user.roles.includes(Role.ADMIN)) return true;
    return user.roles.includes(Role.ORGANIZER) && event.organizerId === user.id;
  }

  /**
   * Can this user see this event (and its sessions and poster)?
   * Published events: everyone. Unpublished events: only ADMIN or the owner.
   */
  canView(user: AuthUser, event: Event): boolean {
    return event.isPublished || this.canManage(user, event);
  }

  /** Existing entry point, kept as it was: decides one action. */
  can(user: AuthUser, action: EventAction, event?: Event): boolean {
    if (action === EventAction.CREATE) {
      return (
        user.roles.includes(Role.ADMIN) || user.roles.includes(Role.ORGANIZER)
      );
    }
    return !!event && this.canManage(user, event);
  }

  authorize(user: AuthUser, action: EventAction, event?: Event): void {
    if (this.can(user, action, event)) return;

    if (user.roles.includes(Role.ORGANIZER) && event) {
      throw eventNotFound(event.id);
    }

    throw new ForbiddenException('You do not have permission to perform this action');
  }
}
