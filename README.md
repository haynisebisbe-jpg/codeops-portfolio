# Campus Events Backend Capstone

A secure RESTful Campus Events API built with NestJS and TypeScript. This capstone demonstrates authentication, role-based authorization, event ownership, request lifecycle management, secure file uploads, WebSockets, email notifications, and AI-assisted event descriptions.

## Technology Stack

- NestJS 12 and TypeScript
- Node.js
- JWT and Passport
- bcryptjs
- class-validator and class-transformer
- Helmet and CORS
- @nestjs/throttler
- Socket.IO and WebSockets
- Sharp
- Nodemailer
- OpenAI Responses API
- Swagger
- Jest and Supertest

## Project Modules

| Module | Responsibility |
|---|---|
| AuthModule | Registration, login, JWT, refresh and logout |
| UsersModule | User management and password verification |
| EventsModule | Event and session management, ownership and policies |
| MailModule | Email notifications |
| AiModule | AI-assisted event descriptions |

## Features

### Authentication and Authorization

- User registration and login.
- Password hashing using bcryptjs.
- JWT access tokens with 15-minute expiry.
- Refresh tokens with 7-day expiry and rotation.
- Logout and protected endpoints.
- Role-based access control: ADMIN, ORGANIZER and STUDENT.
- Event ownership and visibility policies.

### Security

- Helmet security headers.
- Configurable CORS allowlist.
- Environment-based secrets and configuration.
- Global rate limiting and endpoint-specific limits.
- JWT authentication guard.
- Role authorization guard.
- DTO validation and rejection of unexpected properties.
- Secure handling of uploaded files.

### Security and Threat Prevention

| Threat | Mitigation |
|---|---|
| Unauthorized access | JWT authentication guard protects routes. |
| Privilege escalation | Role-based authorization restricts admin, organizer and student actions. |
| Password exposure | Passwords are hashed using bcryptjs. |
| Brute-force requests | Global and endpoint-specific rate limiting. |
| Cross-origin abuse | CORS allowlist configuration. |
| Common web attacks | Helmet security headers. |
| Invalid or malicious input | DTO validation, whitelist and rejection of unexpected properties. |
| Malicious file uploads | File size limits, MIME type and file-signature validation, and Sharp processing. |
| Secret exposure | Environment variables; `.env` excluded from Git. |

### Request Lifecycle

The application demonstrates:

1. Request ID middleware.
2. Authentication and authorization guards.
3. Timing interceptor.
4. DTO validation through ValidationPipe.
5. Controllers and services.
6. Global HTTP exception filter.

Every request receives an `X-Request-Id` response header.

### Events API

- Create, retrieve, update and delete events.
- Retrieve upcoming events.
- Manage event sessions.
- Filter by category, location and publication status.
- Sort and paginate results.
- Enforce event ownership and visibility policies.

### Poster Uploads

- JPEG and PNG image support.
- Maximum upload size of 5 MB.
- MIME type and file-signature validation.
- Sharp-based image processing.
- Generated filenames and configurable upload directory.
- Replacement and cleanup of previous posters.

### WebSockets

The Events Gateway uses Socket.IO with the `/events` namespace.

It supports real-time event notifications:

- `event:updated`
- `event:removed`

The gateway uses the configured CORS allowlist and exposes safe public event information.

### Email Notifications

Nodemailer handles administrator event-update notifications.

Email failures are logged and do not undo successful event updates.

### AI Event Descriptions

Endpoint:

`POST /api/ai/generate-description`

The endpoint:

- Requires an authenticated ADMIN or ORGANIZER.
- Uses the OpenAI Responses API when available.
- Uses a 20-second request timeout.
- Handles provider errors gracefully.
- Provides a local template-based fallback when the API key is missing or the provider is unavailable.
- Applies endpoint-specific rate limiting.

The fallback is generated locally and does not require paid OpenAI API credits.

## Requirements

- Node.js 24 (recommended), or a compatible supported version.
- npm.
- Git.

The project does not enforce a specific Node.js version through a `package.json` engines field.

## Installation

Clone the capstone branch:

```bash
git clone -b capstone https://github.com/haynisebisbe-jpg/codeops-portfolio.git
cd codeops-portfolio
```

Install dependencies:

```bash
npm install
```

## Environment Configuration

Create your local environment file:

```bash
cp .env.example .env
```

Configure the following variables in `.env`:

| Variable | Purpose |
|---|---|
| NODE_ENV | Application environment |
| PORT | API server port |
| CORS_ORIGIN | Allowed frontend origin(s), comma-separated |
| JWT_ACCESS_SECRET | Access token signing secret |
| JWT_REFRESH_SECRET | Refresh token signing secret |
| UPLOAD_DIR | Poster upload directory |
| SMTP_HOST | SMTP server |
| SMTP_PORT | SMTP server port |
| SMTP_USER | SMTP username |
| SMTP_PASS | SMTP password |
| MAIL_FROM | Sender address |
| OPENAI_API_KEY | Optional OpenAI API key |
| OPENAI_MODEL | OpenAI model name |

Use strong, different JWT secrets.

Never commit `.env`, passwords, access tokens, refresh tokens, or API keys.

If OpenAI is unavailable, the local description fallback remains available.

## Running the Application

Development mode:

```bash
npm run start:dev
```

Production build:

```bash
npm run build
```

Production mode (after building):

```bash
npm run start:prod
```

The API address depends on the configured `PORT` value. During local testing, the API runs at:

`http://localhost:3001`

All REST endpoints use the global `/api` prefix.

## Swagger Documentation

Open:

`http://localhost:3001/api/docs`

Use the Authorize button to provide a valid JWT access token for protected endpoints.

Do not include the word `Bearer` when entering the raw token in Swagger's authorization dialog.

## Main API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh tokens |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/logout` | Logout |

### Events

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/events` | List events |
| GET | `/api/events/upcoming` | Get upcoming events |
| GET | `/api/events/example/page` | Get example paginated response |
| GET | `/api/events/:id` | Get an event by ID |
| POST | `/api/events` | Create an event |
| PATCH | `/api/events/:id` | Update an event |
| DELETE | `/api/events/:id` | Delete an event |
| GET | `/api/events/:id/sessions` | List sessions belonging to an event |
| GET | `/api/events/:id/sessions/:sessionId` | Get a specific session |
| PATCH | `/api/events/:id/sessions/:sessionId` | Update a session |
| POST | `/api/events/:id/poster` | Upload an event poster |
| GET | `/api/events/:id/poster` | Download an event poster |

### AI

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/ai/generate-description` | Generate an event description or use local fallback |

### WebSockets

Connect to:

`http://localhost:3001/events`

Namespace:

`/events`

Notifications:

- `event:updated`
- `event:removed`

## Filtering, Sorting, and Pagination

The `GET /api/events` endpoint supports the following optional query parameters:

| Parameter | Description | Example |
|---|---|---|
| `category` | Filter by event category | `?category=technology` |
| `location` | Filter by event location | `?location=Main%20Campus` |
| `isPublished` | Filter by publication status | `?isPublished=true` |
| `sortBy` | Sort by eventDate or title | `?sortBy=eventDate` |
| `order` | Ascending or descending order | `?order=asc` |
| `page` | Select the page number | `?page=2` |
| `limit` | Number of events per page | `?limit=3` |

### Example Request

```text
GET /api/events?category=technology&location=Main%20Campus&isPublished=true&sortBy=eventDate&order=asc&page=1&limit=5
```

### How Filtering, Sorting, and Pagination Work

The API processes event results in three steps:

**1. Filtering**

First, the API filters events by category, location, and publication status. Only events matching the requested conditions remain.

**2. Sorting**

The filtered results are sorted by the requested field and order.

**3. Pagination**

The sorted results are divided into pages using the requested page number and limit.

## Testing

Run the complete automated test suite:

```bash
npm test -- --runInBand
```

Run the production build:

```bash
npm run build
```

Run the TypeScript check:

```bash
npx tsc --noEmit --pretty false
```

Run linting:

```bash
npm run lint
```

### Latest Verified Results

- Test suites: 7 passed.
- Automated tests: 72 passed.
- Production build: passed.
- TypeScript check: passed.
- Sharp image processing: verified locally.
- Git working tree: previously verified clean and synchronized with the remote.

The AI tests cover successful provider responses, missing API keys, provider errors, timeouts, invalid responses and fallback behavior.

## Architecture and Design

The project separates responsibilities into modules, controllers, services, DTOs, guards, policies, middleware, interceptors and exception filters.

Controllers handle HTTP requests, services contain business logic, and DTOs validate incoming data.

Authorization policies enforce ownership and visibility at the service layer.

## Known Limitations

- User and event data are stored in memory rather than a persistent database.
- Rate limiting uses in-memory storage.
- Sharp 0.35.6 was verified locally with a successful image-resizing test. Deployment environments must use a compatible Sharp native binary.
- OpenAI API access requires an available API key and provider quota; the local fallback does not require paid API access.
- Production deployment requires secure environment configuration and appropriate persistent storage.

## Git Workflow

The capstone is maintained on the `capstone` branch.

Check the working tree:

```bash
git status
```

After making and verifying README changes, commit and push them:

```bash
git add README.md
git commit -m "Complete capstone README security and endpoint documentation"
git push origin capstone
```

Never commit `.env` or secrets.

## Conclusion

This project demonstrates the practical application of NestJS backend development, authentication, authorization, security, file handling, real-time communication, AI integration, automated testing and API documentation.
