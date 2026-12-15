# Campus Events API

A RESTful API built with **NestJS and TypeScript** for managing campus events and their sessions.

## Features

- Retrieve all campus events.
- Retrieve upcoming events.
- Retrieve an event by ID.
- Retrieve sessions belonging to an event.
- Retrieve a specific session belonging to an event.
- Create new campus events.
- Filter events by category, location, and publication status.
- Sort events by date or title.
- Paginate event results.
- Validate incoming data and return appropriate HTTP errors.
- Verify that a session belongs to the requested event.
- JWT authentication and role-based authorization.
- Event ownership and visibility policies.
- Poster image upload and download.
- Email notifications for administrator updates.
- Request ID logging and request timing.

## Technologies

- NestJS
- TypeScript
- Node.js
- class-validator
- class-transformer
- bcryptjs
- JSON Web Tokens (JWT)
- RxJS
- @nestjs/throttler
- REST Client (VS Code extension)

## Installation

Clone the repository and navigate into the project directory:

```bash
git clone https://github.com/haynisebisbe-jpg/campus-events-api.git
cd campus-events-api
```

Install dependencies:

```bash
npm install
```

## Build

```bash
npm run build
```

## Run the API

Start the development server:

```bash
npm run start:dev
```

The API runs at:

`http://localhost:3000`

All API endpoints use the global `/api` prefix.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/events` | Get all events |
| GET | `/api/events/upcoming` | Get upcoming events |
| GET | `/api/events/:id` | Get an event by ID |
| GET | `/api/events/:id/sessions` | Get sessions belonging to an event |
| GET | `/api/events/:id/sessions/:sessionId` | Get one session belonging to an event |
| POST | `/api/events` | Create a new event |
| PATCH | `/api/events/:id` | Update an event |
| DELETE | `/api/events/:id` | Delete an event |
| PATCH | `/api/events/:id/sessions/:sessionId` | Update a session |
| POST | `/api/events/:id/poster` | Upload an event poster |
| GET | `/api/events/:id/poster` | Download an event poster |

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

Next, the filtered results are sorted by event date or title in ascending or descending order.

The API sorts a copy of the results using the spread operator, so the original seed data is not changed.

**3. Pagination**

Finally, the API returns only the events belonging to the requested page.

The pagination formula is:

```text
offset = (page - 1) × limit
start = offset
end = start + limit
items = sortedEvents.slice(start, end)
```

The API returns a consistent response containing:

- `items`: Events on the current page.
- `total`: Total number of matching events.
- `page`: Current page number.
- `limit`: Number of events per page.
- `totalPages`: Total number of available pages.

## Data Storage

This project uses in-memory arrays to store events and sessions.

A database is not required for this practical exercise. Data is not permanently saved and resets when the application restarts.

The project includes six sample events and four sample sessions. Two events each have two sessions.

## Validation and Error Handling

The API uses `class-validator`, `class-transformer`, and NestJS `ValidationPipe` to validate incoming data.

The application returns the following HTTP status codes:

| Status Code | Meaning |
|---|---|
| 200 OK | Successful GET or update request |
| 201 Created | Successful resource creation |
| 400 Bad Request | Invalid or incomplete request data |
| 401 Unauthorized | Missing or invalid authentication |
| 403 Forbidden | Insufficient role permissions |
| 404 Not Found | Requested event or session does not exist or is hidden |
| 413 Payload Too Large | Uploaded file exceeds the allowed size |
| 429 Too Many Requests | Rate limit exceeded |

Nested session routes also verify that the requested session belongs to the selected event.

## Testing

API requests are provided in the `requests.http` file and can be executed using the REST Client extension in Visual Studio Code.

All 14 original manual API tests passed before authentication was added.

Since Day 61/62, protected routes require a valid access token. The `requests.http` file includes login requests and uses the returned tokens for subsequent requests.

### Original Manual API Test Results

| No. | Test | Expected Result | Status |
|---|---|---|---|
| 1 | Get all events | 200 OK | Passed |
| 2 | Get upcoming events | 200 OK | Passed |
| 3 | Get one event by ID | 200 OK | Passed |
| 4 | Get sessions for an event | 200 OK | Passed |
| 5 | Get one session | 200 OK | Passed |
| 6 | Filter by category | 200 OK | Passed |
| 7 | Filter by location | 200 OK | Passed |
| 8 | Filter by publication status | 200 OK | Passed |
| 9 | Sort and paginate | 200 OK | Passed |
| 10 | Create a valid event | 201 Created | Passed |
| 11 | Reject incomplete event data | 400 Bad Request | Passed |
| 12 | Request a nonexistent event | 404 Not Found | Passed |
| 13 | Request a session under the wrong event | 404 Not Found | Passed |
| 14 | Create an event with a missing title | 400 Bad Request | Passed |

## Reflection

### 1. What is the difference between a path parameter and a query parameter? Give one example of each.

A path parameter identifies a specific resource. For example, `/api/events/evt-101` uses `evt-101` as the event ID.

A query parameter provides optional information to filter, sort, or paginate results. For example, `/api/events?category=technology` filters events by category.

### 2. Why should `/upcoming` be declared before `/:id`?

Because `/upcoming` is a static route. If the dynamic `/:id` route is declared first, NestJS could interpret `upcoming` as an event ID instead of matching the intended route.

### 3. Why should filtering happen before pagination?

Filtering must happen first so that pagination applies only to matching events. Otherwise, pages could contain fewer relevant results or matching events could be missed.

### 4. If page = 3 and limit = 5, what is the offset and which array index starts the page?

The formula is:

`offset = (page - 1) × limit`

`offset = (3 - 1) × 5 = 10`

The offset is 10, and the page starts at array index 10.

### 5. Why should the controller call the service instead of containing all business logic?

The controller handles HTTP requests and receives request data. The service handles the business logic, such as finding, filtering, sorting, and creating events.

Separating these responsibilities makes the application easier to maintain, understand, and test.

### 6. What status code should be returned when an event does not exist, and why?

The API should return `404 Not Found` because the requested event does not exist in the application's data.

## Day 61 – JWT Authentication

### Features

- User registration and password hashing using bcryptjs.
- Login with email and password.
- JWT access tokens (15-minute expiry).
- JWT refresh tokens (7-day expiry).
- Refresh token rotation and logout.
- Global JWT authentication guard.
- Public registration, login, and refresh endpoints.
- DTO validation using ValidationPipe.
- Swagger documentation with Bearer authentication.

### Authentication Endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/refresh` | Public |
| GET | `/api/auth/me` | JWT required |
| POST | `/api/auth/logout` | JWT required |

### Swagger Documentation

Open `http://localhost:3000/api/docs`.

Use the Authorize button to enter a valid access token.

### Environment Variables

Configure `PORT`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in your `.env` file.

Use separate strong secrets and never commit `.env`.

### Implementation Notes

- Users are currently stored in memory and are lost when the server restarts.
- Passwords and refresh tokens are hashed using bcryptjs.
- Argon2 is specified in the assessment guide but could not be installed in the current Windows ARM64 environment. This remains outstanding.

## Day 62 – Authorization (Roles, Ownership, Policies)

Authentication (Day 61) answers *who are you?* Authorization answers *may you do this to this event?*

### The Three Roles

| Role | What it may do |
|---|---|
| ADMIN | Create, update and delete any event, manage any session, and see unpublished events. |
| ORGANIZER | Create events (becoming their owner). Update or delete only their own events and manage only the sessions of their own events. May see their own unpublished events. |
| STUDENT | View published events and their sessions only. Cannot create or change anything. |

New accounts created with `/api/auth/register` get the STUDENT role.

### How Ownership Is Checked

Every event has an `organizerId`. The server sets it from the signed-in user (`req.user.id`, taken from the verified JWT) when the event is created.

It is never read from the request body. A body containing `organizerId` is rejected with 400.

To change an event, the policy compares `event.organizerId` with `req.user.id`.

A session has no owner of its own. Its owner is the owner of the event it belongs to. The session must also belong to the event in the URL, otherwise the API answers 404.

### 403 or 404?

- **403 Forbidden**: You are signed in, but your role may not perform this action, such as a student editing an event.
- **404 Not Found**: The event or session does not exist, or it is hidden from you. This prevents the API from confirming that someone else's event exists.

The role check happens first, so a student always gets 403 on a write route, even for an event ID that does not exist.

### Where the Checks Live

| Layer | File | Job |
|---|---|---|
| Rate limit | `ThrottlerGuard` in `app.module.ts` | Stops request floods (429). |
| Authentication | `auth/guards/jwt-auth.guard.ts` | Verifies the token and sets `req.user` (401). |
| Role gate | `auth/guards/roles.guard.ts` with `@Roles(...)` | Blocks students on write routes (403). Does not look at events. |
| Policy | `events/policies/event.policy.ts` | Defines `canManage`, `canView`, `can`, and `authorize` rules. |
| Service | `events/events.service.ts` | Loads events, applies policy checks, and performs operations. |
| Controller | `events/events.controller.ts` | Receives HTTP requests and calls service methods. |
| EventPolicyGuard | `events/guards/event-policy.guard.ts` | Implemented and registered as a provider, but not currently attached directly to controller routes. |

### Access Rules Per Endpoint

| Method and path | Who | Success | Errors |
|---|---|---|---|
| GET `/api/events`, `/api/events/upcoming` | Any signed-in user (hidden events are left out) | 200 | 401, 429 |
| GET `/api/events/:id`, `/:id/sessions`, `/:id/sessions/:sessionId` | Any signed-in user, if the event is published or theirs | 200 | 401, 404, 429 |
| POST `/api/events` | ADMIN, ORGANIZER | 201 | 400, 401, 403, 429 |
| PATCH / DELETE `/api/events/:id` | ADMIN, owning ORGANIZER | 200 | 400, 401, 403, 404, 429 |
| PATCH `/api/events/:id/sessions/:sessionId` | ADMIN, owning ORGANIZER | 200 | 400, 401, 403, 404, 429 |
| POST `/api/events/:id/poster` | ADMIN, owning ORGANIZER | 201 | 400, 401, 403, 404, 413, 429 |
| GET `/api/events/:id/poster` | Any signed-in user, if the event is visible to them | 200 | 401, 404, 429 |

### Test Users

Seeded test users all use the password `Password123!`.

| Email | Role | ID |
|---|---|---|
| admin@campus.edu | ADMIN | 1 |
| organizer1@campus.edu | ORGANIZER | 10 |
| organizer2@campus.edu | ORGANIZER | 20 |
| student@campus.edu | STUDENT | 30 |

Organizer 1 owns `evt-101`, `evt-103`, and `evt-105`.

Organizer 2 owns `evt-102`, `evt-104`, and `evt-106`.

`evt-104` and `evt-106` are unpublished, so they are useful for testing visibility.

### Extras

**Poster upload**

`POST /api/events/:id/poster` accepts a multipart form field named `file`.

Only JPEG and PNG files are accepted, with a maximum size of 5 MB. The server checks the real file bytes as well as the reported type.

Files are saved in `./uploads` under generated names rather than the client's original filename. The old poster is deleted when replaced or when the event is deleted.

The file is written only after the policy allows the operation. `./uploads` is not served as a static directory and is in `.gitignore`.

**Email**

When an ADMIN changes an event that belongs to someone else, the owner gets one short email containing the title and a short message.

Email failures are logged and never undo the update.

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` using `.env.example`. Without `SMTP_HOST`, emails are skipped.

**Rate Limiting**

Rate limiting uses `@nestjs/throttler`, counted per client IP and stored in memory.

| Scope | Limit |
|---|---|
| All routes | 100 per 60 seconds |
| `POST /api/auth/login` | 5 per 60 seconds |
| Create, update, delete (events and sessions) | 30 per 60 seconds |
| Poster upload | 10 per 60 seconds |

Too many requests return `429 Too Many Requests` with a `Retry-After` header.

Every request also gets an `X-Request-Id` header. Behind a proxy, configure `trust proxy` so users are not all counted as one IP.

### Running the Tests

```bash
npm install
npm run build
npm test -- --runInBand
```

The automated test suite currently contains six test suites and 65 tests.

It includes tests for authorization, policy rules, services, email failure handling, poster upload, and application behavior over HTTP.

### Test Checklist

| No. | Test case | Expected |
|---|---|---|
| 1 | ADMIN updates evt-102 | 200 |
| 2 | Organizer 10 updates own evt-101 | 200 |
| 3 | Organizer 10 updates evt-102 (owned by 20) | 404 |
| 4 | STUDENT updates evt-101 | 403 |
| 5 | Organizer 10 updates a session under evt-101 | 200 |
| 6 | Organizer 10 updates a session under evt-102 | 404 |
| 7 | STUDENT updates a session | 403 |
| 8 | Event ID does not exist | 404 |
| 9 | Session belongs to a different event than the URL | 404 |
| 10 | Organizer uploads a poster to own event / another's event | 201 / 404 |
| 11 | 6 MB file / `.exe` file | 413 / 400 |
| 12 | 6 login attempts in one minute | 429 on the 6th |
| 13 | ADMIN updates an organizer's event | 200 and one email |

The same requests are available in `requests.http`, sections C and D, for manual testing and screenshots.

## Module 4 – NestJS Middleware, Guards, Interceptors and Pipes

This section demonstrates the NestJS request lifecycle using the Campus Events API.

### 1. Request Lifecycle

A request passes through these stages:

1. Middleware – logs the incoming request.
2. Guards – checks authentication and authorization.
3. Interceptors – measures request execution time.
4. Pipes – validates and transforms incoming data.
5. Controller – receives the request and calls the service.
6. Service – performs the application logic.
7. Interceptor – logs completion time.
8. Response – returns the result to the client.

### 2. Middleware – Request Logging

File: `src/common/request-id.middleware.ts`

The request ID middleware:

- Generates a unique ID for each request.
- Adds the ID to the `X-Request-Id` response header.
- Logs the request ID, HTTP method, and URL.

It is registered in `src/main.ts`.

To test it, send any API request and inspect the terminal running the server. The response should contain an `X-Request-Id` header.

### 3. Guards – Authentication and Authorization

The application uses:

- `JwtAuthGuard` to verify JWT authentication.
- `RolesGuard` to restrict routes according to user roles.
- `EventPolicy` to enforce event ownership and visibility rules through the service layer.

`EventPolicyGuard` is implemented and registered as a provider, but it is not currently attached directly to controller routes.

To test authorization:

- Request a protected endpoint without a token: expect `401 Unauthorized`.
- Attempt a restricted action with an insufficient role: expect `403 Forbidden`.
- Attempt to modify another organizer's event: expect `404 Not Found`.

### 4. Interceptors – Request Timing

File: `src/common/timing.interceptor.ts`

`TimingInterceptor` measures how long an event controller request takes.

It logs:

- Request method and URL when processing starts.
- Request completion time in milliseconds.

It is registered on `EventsController` using `@UseInterceptors(TimingInterceptor)`.

To test it, send a request to an event endpoint and inspect the server terminal for the timing logs.

### 5. Pipes – ParseIntPipe and ValidationPipe

The application uses two types of pipes.

**ParseIntPipe demonstration**

Endpoint:

`GET /api/events/example/page?page=2`

This public demonstration endpoint converts a numeric query parameter into a number.

Valid request:

```bash
curl -i "http://localhost:3000/api/events/example/page?page=2"
```

Expected result: `200 OK`, with `"page": 2`.

Invalid request:

```bash
curl -i "http://localhost:3000/api/events/example/page?page=hello"
```

Expected result: `400 Bad Request`.

**Global ValidationPipe**

The application registers `ValidationPipe` in `src/main.ts` with:

- `whitelist: true`
- `forbidNonWhitelisted: true`
- `transform: true`

DTO classes use `class-validator` and `class-transformer` to validate incoming data and reject unexpected properties.

### 6. Build and Test

Run these commands from the project directory:

```bash
npm run build
npm test -- --runInBand
```

The latest verification completed successfully:

- Build: passed.
- Test suites: 6 passed.
- Tests: 65 passed.
- ParseIntPipe valid input: HTTP 200.
- ParseIntPipe invalid input: HTTP 400.

## License

This project was developed for educational purposes as part of the CodeOps Module 4 Day 56 practical exercise.