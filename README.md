# EventManagement

## EventHive API

Backend for an event and ticket booking platform. Organizers publish events; users search them, book seats and cancel bookings. Seat counts stay consistent even when many people book at once.

**Live URL:** [https://event-hive-three-xi.vercel.app/](https://event-hive-three-xi.vercel.app/)

**Interview video:** [Video](https://drive.google.com/drive/folders/1gPPC9L0qMcyA3MVDR3bvuh_I1gABdYnU?usp=drive_link)

## Tech stack

Node.js (22/24 LTS), TypeScript (strict), Express 5, PostgreSQL with the native `pg` driver (no ORM), bcrypt, jsonwebtoken.

## Setup

```bash
git clone https://github.com/yousuf-2004/EventManagement.git
cd EventManagement
npm install
cp .env.example .env   # then fill in the values
npm run dev
```

Tables are created automatically when the server starts.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Run with auto reload |
| `npm run typecheck` | Type check only |
| `npm run build` | Type check and bundle into `dist/server.js` |
| `npm start` | Run the compiled server |

## Environment variables

| Name | Description |
| --- | --- |
| `PORT` | Server port (default `3000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Long random string used to sign tokens |
| `JWT_EXPIRES_IN` | Access token lifetime (default `7d`) |

## Project structure

```text
├── README.md
├── .env.example
├── package.json
├── tsconfig.json
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   ├── db.ts
    │   └── env.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   └── error.middleware.ts
    ├── utils/
    │   ├── AppError.ts
    │   ├── sendResponse.ts
    │   └── types.ts
    └── modules/
        ├── auth/
        ├── event/
        └── booking/
```

## Authentication

Protected endpoints need `Authorization: Bearer <token>` or `Authorization: <token>`.

| Role | Can do |
| --- | --- |
| `attendee` | Register, log in, browse events, book and cancel own bookings |
| `organizer` | Everything above (except booking own events), plus create, update and delete own events |

## Response format

```json
{ "success": true, "message": "Operation description", "data": {} }
```

```json
{ "success": false, "message": "Validation Error", "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }] }
```

## Health check

`GET /` returns a simple API status response for deployment checks. The 10 required API endpoints are listed below.

## Endpoints

| # | Method | Path | Access | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| 1 | POST | `/api/v1/auth/signup` | Public | 201 | 400, 409 |
| 2 | POST | `/api/v1/auth/login` | Public | 200 | 400, 401 |
| 3 | POST | `/api/v1/events` | Organizer | 201 | 400, 401, 403 |
| 4 | GET | `/api/v1/events?search=` | Public | 200 | 400 |
| 5 | GET | `/api/v1/events/:id` | Public | 200 | 400, 404 |
| 6 | PATCH | `/api/v1/events/:id` | Owner organizer | 200 | 400, 401, 403, 404 |
| 7 | DELETE | `/api/v1/events/:id` | Owner organizer | 200 | 400, 401, 403, 404 |
| 8 | POST | `/api/v1/bookings` | Any user | 201 | 400, 401, 403, 404 |
| 9 | GET | `/api/v1/bookings` | Any user | 200 | 401 |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner | 200 | 400, 401, 403, 404, 409 |

### 1. Sign up

`role` is optional (`attendee` by default). Password: at least 6 characters.

```json
{ "name": "Sarah Connor", "email": "sarah@eventhive.com", "password": "securePassword123", "role": "organizer" }
```

Returns the user (`id`, `name`, `email`, `role`, `created_at`, `updated_at`).

### 2. Log in

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

Returns `{ "token": "...", "user": { "id", "name", "email", "role" } }`.

### 3. Create event

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

Returns the event. `available_seats` starts equal to `total_seats`; `organizer_id` comes from the token.

### 4. List events

Newest first. `search` is a case-insensitive partial match on title or description.

### 5. Get one event

Returns the event with `organizer: { id, name, email }`.

### 6. Update event

Send at least one of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price`.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

Changing `total_seats` sets `available_seats = total_seats - confirmed tickets`. A total below tickets sold is rejected.

### 7. Delete event

Rejected while confirmed bookings exist. Cancelled bookings are deleted with the event.

### 8. Book tickets

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Returns the booking. Rejected for your own event, a past event or insufficient seats.

### 9. My bookings

Newest first, each with `event: { id, title, date, location }`.

### 10. Cancel booking

No body. Seats are returned to the event. Rejected if already cancelled or the event has started.

## Deployment (Render + NeonDB)

1. Create a PostgreSQL database on NeonDB and copy its connection string.
2. Push this project to a public GitHub repository.
3. On Render, create a **Web Service** from the repository.
4. Build command: `npm install --include=dev && npm run build`
5. Start command: `npm start`
6. Add `DATABASE_URL`, `JWT_SECRET` and `JWT_EXPIRES_IN`. Render provides `PORT`.
