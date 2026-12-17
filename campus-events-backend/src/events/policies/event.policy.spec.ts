import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '../../auth/enums/role.enum';
import type { AuthUser } from '../../auth/auth-user.type';
import type { Event } from '../interfaces/event.interface';
import { EventAction, EventPolicy } from './event.policy';

const admin: AuthUser = { id: 1, email: 'admin@campus.edu', roles: [Role.ADMIN] };
const owner: AuthUser = { id: 10, email: 'o1@campus.edu', roles: [Role.ORGANIZER] };
const otherOrganizer: AuthUser = { id: 20, email: 'o2@campus.edu', roles: [Role.ORGANIZER] };
const student: AuthUser = { id: 30, email: 's@campus.edu', roles: [Role.STUDENT] };

const makeEvent = (isPublished: boolean): Event => ({
  id: 'evt-test',
  organizerId: 10, // owned by `owner`
  title: 'Test event',
  description: 'Test',
  location: 'Main Campus',
  eventDate: '2026-12-31T09:00:00.000Z',
  category: 'technology',
  isPublished,
});

describe('EventPolicy', () => {
  const policy = new EventPolicy();
  const published = makeEvent(true);
  const unpublished = makeEvent(false);

  describe('canManage', () => {
    it('lets an ADMIN manage any event', () => {
      expect(policy.canManage(admin, published)).toBe(true);
    });

    it('lets an ORGANIZER manage their own event', () => {
      expect(policy.canManage(owner, published)).toBe(true);
    });

    it('does not let an ORGANIZER manage someone else\'s event', () => {
      expect(policy.canManage(otherOrganizer, published)).toBe(false);
    });

    it('does not let a STUDENT manage any event', () => {
      expect(policy.canManage(student, published)).toBe(false);
    });

    it('does not let a STUDENT manage an event just because the ids match', () => {
      const studentWithOwnerId: AuthUser = { ...student, id: 10 };
      expect(policy.canManage(studentWithOwnerId, published)).toBe(false);
    });
  });

  describe('canView', () => {
    it('shows a published event to everyone', () => {
      for (const user of [admin, owner, otherOrganizer, student]) {
        expect(policy.canView(user, published)).toBe(true);
      }
    });

    it('shows an unpublished event to an ADMIN and to its owner only', () => {
      expect(policy.canView(admin, unpublished)).toBe(true);
      expect(policy.canView(owner, unpublished)).toBe(true);
      expect(policy.canView(otherOrganizer, unpublished)).toBe(false);
      expect(policy.canView(student, unpublished)).toBe(false);
    });
  });

  describe('can (create)', () => {
    it('lets ADMIN and ORGANIZER create events, not STUDENT', () => {
      expect(policy.can(admin, EventAction.CREATE)).toBe(true);
      expect(policy.can(owner, EventAction.CREATE)).toBe(true);
      expect(policy.can(student, EventAction.CREATE)).toBe(false);
    });
  });

  describe('authorize', () => {
    it('does nothing when the action is allowed', () => {
      expect(() => policy.authorize(owner, EventAction.UPDATE, published)).not.toThrow();
    });

    it('hides the event from a non-owner ORGANIZER with 404', () => {
      expect(() =>
        policy.authorize(otherOrganizer, EventAction.UPDATE, published),
      ).toThrow(NotFoundException);
    });

    it('answers a STUDENT with 403', () => {
      expect(() =>
        policy.authorize(student, EventAction.UPDATE, published),
      ).toThrow(ForbiddenException);
    });
  });
});
