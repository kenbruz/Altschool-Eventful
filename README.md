# Eventful

Eventful is an event management and ticketing platform. Creators publish events, attendees buy tickets with Paystack and receive a unique QR code per ticket, and creators scan the QR codes at the door. It also sends confirmation and reminder emails and gives creators analytics and payment records.

Built for the 3rd Semester Examination.

## Tech stack

- Backend: Node.js, TypeScript, Express
- Database: PostgreSQL (Neon) with Prisma ORM
- Cache: Redis (Upstash) with ioredis
- Payments: Paystack (initialize, verify, signed webhook)
- QR codes: qrcode (generate), html5-qrcode (scan)
- Email: Nodemailer with Gmail SMTP
- Validation: Zod
- Security: bcrypt, JWT, helmet, CORS, express-rate-limit
- Tests: Vitest and Supertest
- API docs: Postman collection in docs/Eventful.postman_collection.json
- Frontend: React, TypeScript, Vite, Tailwind CSS, React Router, Axios

## Features

- Authentication and authorization: register, login, bcrypt hashing, JWT, roles (CREATOR, EVENTEE), protected routes
- Events: create, edit, cancel, delete (owner only), categories, search, filter, pagination, share links
- Tickets and payments: Paystack checkout, server-side verification, signed webhook, one QR code per ticket, up to 10 tickets per purchase
- QR check-in: the database decides if a ticket is valid, and each ticket works once
- Sharing: WhatsApp, X, Facebook and copy link
- Reminders: creator default reminders plus each attendee's own, with any time in minutes
- Analytics: attendees, tickets sold, tickets scanned and revenue, all-time and per event, plus payment history
- Caching: Redis cache-aside for public event data
- Rate limiting: global limit plus a stricter limit on register and login

## Project structure

    EVENTFUL/
      backend/
        prisma/        schema, migrations, seed
        src/
          config/      env, prisma and redis clients
          middleware/  auth, validate, error handler
          modules/     auth, events, payments, tickets, checkin, dashboard, reminders
          utils/       AppError and async handler
        tests/         Vitest and Supertest tests
      frontend/
        src/
          api/         Axios client
          components/  Navbar, Footer, EventCard
          pages/       Home, Events, EventDetails, AuthPage, MyTickets, PaymentCallback, Dashboard, Scan
      docs/            Postman collection

Each backend module has routes, a controller and a service.

## Getting started

Requirements: Node.js 20+, a PostgreSQL database (Neon), a Redis database (Upstash), a Paystack account (test mode), a Gmail App Password.

### Backend

    cd backend
    npm install

Create backend/.env (never commit it):

    PORT=4000
    DATABASE_URL="postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require"
    REDIS_URL="rediss://default:PASSWORD@HOST:6379"
    JWT_SECRET="a-long-random-string-of-at-least-16-characters"
    PAYSTACK_SECRET_KEY="sk_test_your_key_here"
    CLIENT_URL="http://localhost:5173"
    SMTP_USER="you@gmail.com"
    SMTP_PASS="your16letterapppassword"

Create the tables and categories:

    npx prisma migrate deploy
    npx prisma db seed

Add the database safety checks once, in the SQL editor:

    ALTER TABLE "Event"
      ADD CONSTRAINT tickets_not_over_capacity CHECK ("ticketsSold" <= "capacity"),
      ADD CONSTRAINT price_not_negative CHECK ("priceKobo" >= 0),
      ADD CONSTRAINT capacity_positive CHECK ("capacity" > 0);

Start the API on http://localhost:4000:

    npm run dev

### Frontend

    cd frontend
    npm install
    npm run dev

The site runs on http://localhost:5173.

### Using the app

1. Sign up as a creator and create an event at /dashboard.
2. Sign up as an attendee, open the event and buy tickets. On the Paystack test page choose Success.
3. Open My Tickets and click Show QR code.
4. Log in as the creator, open /scan and scan the QR code.

## Tests

    cd backend
    npm test

44 tests in five files cover authentication, events and caching, payments and the webhook, check-in and analytics, and reminders. Test accounts start with vitest_ and are deleted afterwards. Paystack is faked in the payment tests, so no money or network calls are involved.

## API documentation

Import docs/Eventful.postman_collection.json into Postman. Login requests save tokens and ids as variables, so the requests can be run in order.

## Database design

Nine tables: User, Category, Event, Payment, Ticket, CheckIn, EventReminderDefault, UserReminder, Notification.

Key constraints:

- Payment.reference is unique, so a repeated webhook finds the same payment.
- CheckIn.ticketId is unique, so a ticket cannot be checked in twice, even by two scanners at once.
- Notification is unique per user, event and reminder time, so a reminder is never sent twice.
- CHECK constraints: ticketsSold <= capacity, priceKobo >= 0, capacity > 0.
- Money is stored as integers in kobo (N5,000 is 500000) to avoid rounding errors.

## Design decisions

### Payments are never trusted from the browser

1. initialize creates a PENDING payment and reserves tickets in one transaction. The reservation only succeeds while capacity remains, which prevents overselling.
2. The buyer pays on Paystack.
3. The server asks Paystack's server for the real status and checks the amount and currency.
4. A single conditional update moves the payment from PENDING to SUCCESS and creates the tickets. A repeated verify or webhook changes nothing, so no duplicate tickets are made.
5. The webhook checks the x-paystack-signature header (HMAC SHA512 of the raw body) first.
6. Every 5 minutes, tickets held by abandoned payments (older than 30 minutes) are released.

### QR codes

The QR holds only a random 32-character ticket code, with no personal data. On every scan the server checks in the database: the ticket exists, the payment is SUCCESS, the event belongs to the scanning creator, the event is not cancelled, and the ticket has not been scanned.

### Caching

Event lists, details and homepage stats use Redis cache-aside with short expiry (60, 120 and 300 seconds). Every create, edit, cancel, delete or purchase clears the affected keys, so data is not stale. Payments, ticket validation and check-ins always use the database.

### Reminders

A job runs every minute. It finds ticket holders with confirmed payments, combines the creator's default reminder times with the attendee's own, and sends any that are due. Each email is recorded before sending, protected by a unique constraint, so duplicates cannot happen. Cancelled events send a cancellation email instead.

### Security

- bcrypt password hashing
- JWT with a role claim, checked on every protected route
- Ownership checks, so creators only see and change their own events, analytics and payments
- Zod validation of request bodies
- Prisma parameterised queries
- Rate limiting
- Paystack signature check and server-side verification
- Unique constraints on payment reference and check-in
- The same error for wrong email and wrong password
- helmet, and CORS limited to the frontend origin
- .env kept out of Git

## Scope and limitations

- Attendees buy tickets directly, with no creator approval.
- Free events are not supported.
- Only the event creator can scan tickets, with no separate staff accounts.
- Reminders are sent by email only, using a scheduled check every minute backed by a unique Notification table. BullMQ would be the next step for larger scale.
- Cancelling an event emails ticket holders but does not refund automatically.
- Paystack runs in test mode.
- Instagram has no web share link, so sharing uses WhatsApp, X, Facebook and copy link.

## Possible exam questions

**How do you prevent a ticket being used twice?** Check-in inserts a row into CheckIn, and ticketId is unique. Two simultaneous scans give one success and one 409.

**How do you stop overselling?** Tickets are reserved by one atomic update that only succeeds while capacity remains, with a database CHECK constraint as a backup.

**What if Paystack sends the same webhook twice?** Only one request can move the payment from PENDING to SUCCESS, so tickets are created once. A test sends it three times.

**Why not trust the frontend's payment result?** The browser can be tampered with, so the server verifies with Paystack and compares the amount.

**Why is Redis not used for check-in or payment?** They must reflect the true current state, and a cache can be stale.

**How do you prevent stale cache?** Short expiry times, and every write clears the related keys.

**Why is the QR safe?** It holds only a random 128-bit code, and the server checks everything in the database.

**How does a creator only see their own data?** Queries filter by the logged-in user's id, and event routes check ownership.

## Before publishing

- Make sure .env is in .gitignore and was never committed.
- Rotate the database, Redis, Paystack and Gmail secrets.
