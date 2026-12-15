
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Role } from '../auth/enums/role.enum';
import type { AuthUser } from '../auth/auth-user.type';
import type { MailService } from '../mail/mail.service';
import type { UsersService } from '../users/users.service';
import { events, sessions } from './events.data';
import { EventsService } from './events.service';
import { EventPolicy } from './policies/event.policy';

// The seed data lives in module-level arrays, so each test starts from a fresh copy.
const seedEvents = structuredClone(events);
const seedSessions = structuredClone(sessions);

const admin: AuthUser = { id: 1, email: 'admin@campus.edu', roles: [Role.ADMIN] };
const organizer10: AuthUser = { id: 10, email: 'organizer1@campus.edu', roles: [Role.ORGANIZER] };
const organizer20: AuthUser = { id: 20, email: 'organizer2@campus.edu', roles: [Role.ORGANIZER] };
const student: AuthUser = { id: 30, email: 'student@campus.edu', roles: [Role.STUDENT] };

// A pretend mail service that records what it was asked to send.
class FakeMail {
  sent: Array<{ to: string; title: string }> = [];
  shouldFail = false;

  async sendEventUpdated(to: string, title: string): Promise<void> {
    if (this.shouldFail) throw new Error('SMTP is down');
    this.sent.push({ to, title });
  }
}

const fakeUsers = {
  async findById(id: number) {
    const emails: Record<number, string> = {
      10: 'organizer1@campus.edu',
      20: 'organizer2@campus.edu',
    };
    return emails[id] ? { id, email: emails[id] } : undefined;
  },
};

// Lets fire-and-forget work (the email) finish before we look at the result.
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

// A complete, valid 1x1 PNG image for upload tests.
const pngBytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
  'base64',
);

describe('EventsService', () => {
  let service: EventsService;
  let mail: FakeMail;

  beforeEach(() => {
    events.splice(0, events.length, ...structuredClone(seedEvents));
    sessions.splice(0, sessions.length, ...structuredClone(seedSessions));

    mail = new FakeMail();
    service = new EventsService(
      new EventPolicy(),
      fakeUsers as unknown as UsersService,
      mail as unknown as MailService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('update event (checklist tests 1, 2, 3, 4, 8)', () => {
    it('1. ADMIN updates evt-102 (owned by organizer 20)', () => {
      const updated = service.update(admin, 'evt-102', { title: 'Changed by admin' });
      expect(updated.title).toBe('Changed by admin');
    });

    it('2. organizer 10 updates their own evt-101', () => {
      const updated = service.update(organizer10, 'evt-101', { location: 'Hall A' });
      expect(updated.location).toBe('Hall A');
    });

    it('3. organizer 10 updating evt-102 (owned by 20) gets 404', () => {
      expect(() => service.update(organizer10, 'evt-102', { title: 'Hijack' })).toThrow(
        NotFoundException,
      );
      expect(service.getEvent('evt-102').title).toBe('Business Leadership Workshop');
    });

    it('4. a STUDENT gets 403', () => {
      expect(() => service.update(student, 'evt-101', { title: 'Nope' })).toThrow(
        ForbiddenException,
      );
    });

    it('8. an event that does not exist gets 404', () => {
      expect(() => service.update(admin, 'evt-999', { title: 'x' })).toThrow(NotFoundException);
      expect(() => service.update(organizer10, 'evt-999', { title: 'x' })).toThrow(
        NotFoundException,
      );
    });

    it('never copies id or organizerId, even if they are passed in', () => {
      const sneaky = { title: 'New', organizerId: 99, id: 'evt-hacked' };
      const updated = service.update(organizer10, 'evt-101', sneaky);
      expect(updated.title).toBe('New');
      expect(updated.organizerId).toBe(10);
      expect(updated.id).toBe('evt-101');
    });
  });

  describe('update session (checklist tests 5, 6, 7, 8, 9)', () => {
    it('5. organizer 10 updates a session under their own evt-101', () => {
      const updated = service.updateSession(organizer10, 'evt-101', 'ses-201', { room: 'Room 9' });
      expect(updated.room).toBe('Room 9');
    });

    it('6. organizer 10 updating a session under evt-102 gets 404', () => {
      expect(() =>
        service.updateSession(organizer10, 'evt-102', 'ses-203', { room: 'Room 9' }),
      ).toThrow(NotFoundException);
    });

    it('7. a STUDENT gets 403', () => {
      expect(() =>
        service.updateSession(student, 'evt-101', 'ses-201', { room: 'Room 9' }),
      ).toThrow(ForbiddenException);
    });

    it('8. a missing event or a missing session gets 404', () => {
      expect(() => service.updateSession(admin, 'evt-999', 'ses-201', {})).toThrow(NotFoundException);
      expect(() => service.updateSession(admin, 'evt-101', 'ses-999', {})).toThrow(NotFoundException);
    });

    it('9. a session that belongs to a different event than the URL gets 404', () => {
      // ses-203 belongs to evt-102, not evt-101
      expect(() => service.updateSession(admin, 'evt-101', 'ses-203', {})).toThrow(NotFoundException);
      expect(() => service.updateSession(organizer10, 'evt-101', 'ses-203', {})).toThrow(
        NotFoundException,
      );
    });

    it('ADMIN may update a session under any event', () => {
      const updated = service.updateSession(admin, 'evt-102', 'ses-203', { room: 'Admin room' });
      expect(updated.room).toBe('Admin room');
    });

    it('rejects an end time that is not after the start time', () => {
      expect(() =>
        service.updateSession(admin, 'evt-101', 'ses-201', { endsAt: '2026-12-04T08:00:00.000Z' }),
      ).toThrow(BadRequestException);
    });
  });

  describe('visibility of unpublished events', () => {
    // evt-104 and evt-106 are unpublished and owned by organizer 20.
    it('a STUDENT only sees published events in the list', () => {
      const { items } = service.findAll(student, { limit: 50 });
      expect(items.length).toBe(4);
      expect(items.every((event) => event.isPublished)).toBe(true);
    });

    it('ADMIN sees everything, and the owner sees their own unpublished events', () => {
      expect(service.findAll(admin, { limit: 50 }).total).toBe(6);
      expect(service.findAll(organizer20, { limit: 50 }).total).toBe(6);
      expect(service.findAll(organizer10, { limit: 50 }).total).toBe(4);
    });

    it('an unpublished event looks missing (404) to students and other organizers', () => {
      expect(() => service.findOne(student, 'evt-104')).toThrow(NotFoundException);
      expect(() => service.findOne(organizer10, 'evt-104')).toThrow(NotFoundException);
      expect(service.findOne(organizer20, 'evt-104').id).toBe('evt-104');
      expect(service.findOne(admin, 'evt-104').id).toBe('evt-104');
    });

    it('sessions of a hidden event are hidden too', () => {
      events.find((event) => event.id === 'evt-101')!.isPublished = false;
      expect(() => service.findSessions(student, 'evt-101')).toThrow(NotFoundException);
      expect(() => service.findSession(student, 'evt-101', 'ses-201')).toThrow(NotFoundException);
      expect(service.findSessions(organizer10, 'evt-101').length).toBe(2);
    });

    it('a session under the wrong event is still 404 for readers', () => {
      expect(() => service.findSession(student, 'evt-102', 'ses-201')).toThrow(NotFoundException);
    });
  });

  describe('create event', () => {
    const dto = {
      title: 'Sports Day',
      description: 'Fun',
      location: 'Field',
      eventDate: '2026-12-30T09:00:00.000Z',
      category: 'sports',
    };

    it('sets the owner from the signed-in user and starts unpublished', () => {
      const created = service.create(organizer10, dto);
      expect(created.organizerId).toBe(10);
      expect(created.isPublished).toBe(false);
    });

    it('a STUDENT cannot create events', () => {
      expect(() => service.create(student, dto)).toThrow(ForbiddenException);
    });
  });

  describe('extra: email when an admin edits someone else\'s event (test 13)', () => {
    it('sends one email to the owner', async () => {
      service.update(admin, 'evt-102', { title: 'Admin edit' });
      await flush();
      expect(mail.sent).toEqual([{ to: 'organizer2@campus.edu', title: 'Admin edit' }]);
    });

    it('sends nothing when an organizer edits their own event', async () => {
      service.update(organizer10, 'evt-101', { title: 'Own edit' });
      await flush();
      expect(mail.sent.length).toBe(0);
    });

    it('keeps the update even if the email fails', async () => {
      mail.shouldFail = true;
      const updated = service.update(admin, 'evt-102', { title: 'Still saved' });
      await flush();
      expect(updated.title).toBe('Still saved');
      expect(service.getEvent('evt-102').title).toBe('Still saved');
    });
  });

  describe('extra: poster upload (test 10)', () => {
    let dir: string;

    beforeAll(async () => {
      dir = await mkdtemp(join(tmpdir(), 'campus-posters-'));
      process.env.UPLOAD_DIR = dir;
    });

    afterAll(async () => {
      delete process.env.UPLOAD_DIR;
      await rm(dir, { recursive: true, force: true });
    });

    const png = () => ({ buffer: pngBytes, mimetype: 'image/png', size: pngBytes.length });

    it('the owner can upload; the file gets a server-generated name', async () => {
      const result = await service.uploadPoster(organizer10, 'evt-101', png());
      expect(result.id).toBe('evt-101');
      expect(result.posterFile.endsWith('.png')).toBe(true);
      expect(service.getEvent('evt-101').posterFile).toBe(result.posterFile);
      expect((await readdir(dir)).length).toBe(1);
    });

    it('another organizer gets 404 and no file is written', async () => {
      const before = (await readdir(dir)).length;
      await expect(service.uploadPoster(organizer10, 'evt-102', png())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect((await readdir(dir)).length).toBe(before);
    });

    it('a fake image (right type, wrong bytes) gets 400', async () => {
      const fake = { buffer: Buffer.from('MZ not an image'), mimetype: 'image/png', size: 15 };
      await expect(service.uploadPoster(admin, 'evt-101', fake)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('a missing file gets 400', async () => {
      await expect(service.uploadPoster(admin, 'evt-101', undefined)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('a new poster replaces the old file', async () => {
      await service.uploadPoster(admin, 'evt-103', png());
      await service.uploadPoster(admin, 'evt-103', png());
      const files = await readdir(dir);
      const stored = service.getEvent('evt-103').posterFile!;
      expect(files.includes(stored)).toBe(true);
      // evt-101 has one poster from the first test, evt-103 has exactly one now.
      expect(files.length).toBe(2);
    });

    it('a poster of a hidden event is hidden too', async () => {
      await service.uploadPoster(organizer20, 'evt-104', png());
      expect(() => service.getPoster(student, 'evt-104')).toThrow(NotFoundException);
      expect(service.getPoster(organizer20, 'evt-104').contentType).toBe('image/png');
    });
  });
});
