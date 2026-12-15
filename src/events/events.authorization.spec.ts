import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { AppModule } from '../app.module';

// These tests start the whole application (guards, pipes, JWT) and call it
// over HTTP, like Postman does. They use the seeded in-memory users.
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-for-jest-only-123456';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-for-jest-only-123456';

const PASSWORD = 'Password123!';
const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  // Same setup as main.ts
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.init();
  return app;
}

async function login(app: INestApplication, email: string): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password: PASSWORD })
    .expect(201);
  return response.body.accessToken as string;
}

describe('Authorization over HTTP', () => {
  let app: INestApplication;
  let uploadDir: string;
  let admin: string;
  let organizer10: string;
  let organizer20: string;
  let student: string;

  beforeAll(async () => {
    uploadDir = await mkdtemp(join(tmpdir(), 'campus-http-posters-'));
    process.env.UPLOAD_DIR = uploadDir;
    app = await createApp();
    admin = await login(app, 'admin@campus.edu');
    organizer10 = await login(app, 'organizer1@campus.edu');
    organizer20 = await login(app, 'organizer2@campus.edu');
    student = await login(app, 'student@campus.edu');
  }, 60_000);

  afterAll(async () => {
    await app.close();
    delete process.env.UPLOAD_DIR;
    await rm(uploadDir, { recursive: true, force: true });
  });

  const patch = (path: string, token: string, body: object) =>
    request(app.getHttpServer())
      .patch(`/api/events${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const get = (path: string, token?: string) => {
    const req = request(app.getHttpServer()).get(`/api/events${path}`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  describe('update event', () => {
    it('1. ADMIN updates evt-102 -> 200', async () => {
      const res = await patch('/evt-102', admin, { title: 'Admin was here' }).expect(200);
      expect(res.body.title).toBe('Admin was here');
    });

    it('2. organizer 10 updates own evt-101 -> 200', async () => {
      await patch('/evt-101', organizer10, { location: 'Hall A' }).expect(200);
    });

    it('3. organizer 10 updates evt-102 (owner 20) -> 404', async () => {
      await patch('/evt-102', organizer10, { title: 'Hijack' }).expect(404);
    });

    it('4. STUDENT updates evt-101 -> 403', async () => {
      await patch('/evt-101', student, { title: 'Nope' }).expect(403);
    });

    it('8. event does not exist -> 404 (and 403 for a student, role gate first)', async () => {
      await patch('/evt-999', organizer10, { title: 'x' }).expect(404);
      await patch('/evt-999', student, { title: 'x' }).expect(403);
    });

    it('the body can never set the owner (400)', async () => {
      await patch('/evt-101', organizer10, { organizerId: 20 }).expect(400);
    });

    it('no token -> 401', async () => {
      await request(app.getHttpServer()).patch('/api/events/evt-101').send({ title: 'x' }).expect(401);
    });
  });

  describe('update session', () => {
    it('5. organizer 10 updates a session of own evt-101 -> 200', async () => {
      await patch('/evt-101/sessions/ses-201', organizer10, { room: 'Room 9' }).expect(200);
    });

    it('6. organizer 10 updates a session under evt-102 -> 404', async () => {
      await patch('/evt-102/sessions/ses-203', organizer10, { room: 'Room 9' }).expect(404);
    });

    it('7. STUDENT updates a session -> 403', async () => {
      await patch('/evt-101/sessions/ses-201', student, { room: 'Room 9' }).expect(403);
    });

    it('8. missing event or session -> 404', async () => {
      await patch('/evt-999/sessions/ses-201', admin, { room: 'x' }).expect(404);
      await patch('/evt-101/sessions/ses-999', admin, { room: 'x' }).expect(404);
    });

    it('9. session belongs to a different event than the URL -> 404', async () => {
      await patch('/evt-101/sessions/ses-203', admin, { room: 'x' }).expect(404);
    });
  });

  describe('who can read what', () => {
    it('GET routes need a token -> 401', async () => {
      await get('').expect(401);
      await get('/evt-101').expect(401);
    });

    it('a STUDENT does not see unpublished events', async () => {
      const list = await get('?limit=50', student).expect(200);
      expect(list.body.items.every((event: { isPublished: boolean }) => event.isPublished)).toBe(true);
      await get('/evt-104', student).expect(404);
    });

    it('owner and ADMIN see an unpublished event, another organizer does not', async () => {
      await get('/evt-104', organizer20).expect(200);
      await get('/evt-104', admin).expect(200);
      await get('/evt-104', organizer10).expect(404);
    });

    it('a STUDENT cannot create an event -> 403', async () => {
      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${student}`)
        .send({
          title: 'x',
          description: 'x',
          location: 'x',
          eventDate: '2026-12-30T09:00:00.000Z',
          category: 'x',
        })
        .expect(403);
    });
  });

  describe('extra: poster upload', () => {
    const upload = (path: string, token: string, file: Buffer, filename: string, contentType: string) =>
      request(app.getHttpServer())
        .post(`/api/events${path}/poster`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', file, { filename, contentType });

    it('10. owner uploads -> 201, another organizer -> 404, student -> 403', async () => {
      await upload('/evt-101', organizer10, pngBytes, 'poster.png', 'image/png').expect(201);
      await upload('/evt-102', organizer10, pngBytes, 'poster.png', 'image/png').expect(404);
      await upload('/evt-101', student, pngBytes, 'poster.png', 'image/png').expect(403);
    });

    it('11. a .exe file -> 400 and a 6 MB file -> 413', async () => {
      await upload('/evt-101', organizer10, Buffer.from('MZ'), 'virus.exe', 'application/x-msdownload').expect(400);
      const big = Buffer.concat([pngBytes, Buffer.alloc(6 * 1024 * 1024)]);
      await upload('/evt-101', organizer10, big, 'big.png', 'image/png').expect(413);
    });

    it('a signed-in student can download the poster of a published event', async () => {
      const res = await get('/evt-101/poster', student).expect(200);
      expect(res.headers['content-type']).toContain('image/png');
    });
  });
});

describe('Rate limiting', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('12. the 6th login attempt within a minute -> 429', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'student@campus.edu', password: 'WrongPassword1!' });

    for (let i = 1; i <= 5; i++) {
      await attempt().expect(401);
    }
    await attempt().expect(429);
  }, 60_000);
});
