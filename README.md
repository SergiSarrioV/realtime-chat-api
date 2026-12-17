# Realtime Chat API

[![CI](https://github.com/SergiSarrioV/realtime-chat-api/actions/workflows/ci.yml/badge.svg)](https://github.com/SergiSarrioV/realtime-chat-api/actions/workflows/ci.yml)
[![License: All rights reserved](https://img.shields.io/badge/License-All_rights_reserved-lightgrey.svg)](LICENSE)

A real-time messaging backend for team chat apps: private and room messages over WebSockets, a REST API, and offline delivery through a message queue.

I built it as the backend for **iWalkie**, my own walkie-talkie and chat app project. It focuses on the parts of a chat system that are hard to get right: authentication, keeping each company's data separate, and delivering messages to people who are not connected.

**Stack:** Node.js · Express · Socket.IO · MongoDB (Mongoose) · RabbitMQ · JWT · Docker · Jest

## Features

- **Real-time messaging:** private and room messages with Socket.IO.
- **Offline delivery:** messages for disconnected users wait in a durable RabbitMQ queue and are delivered when they reconnect.
- **Multi-tenant:** every room belongs to a company, and users only see who is online in their own company.
- **Authentication:** short-lived JWT access tokens and revocable refresh tokens, stored as hashes.
- **Rooms and roles:** admins can add, remove and block members.
- **Invitations:** company admins invite workers with single-use links that expire.
- **Plan limits:** each plan has a maximum number of rooms and workers.
- **Security:** Helmet, rate limiting, input validation and protection against NoSQL injection.
- **Push-to-talk (experimental):** one speaker at a time per room, with audio handled by LiveKit.

## Architecture

```mermaid
flowchart LR
    Client["Client<br/>(web / mobile)"]

    subgraph API["Realtime Chat API"]
        REST["REST API<br/>(Express)"]
        WS["WebSocket gateway<br/>(Socket.IO)"]
    end

    Mongo[("MongoDB")]
    MQ[["RabbitMQ<br/>offlineMessages"]]

    Client -- "HTTP + JWT" --> REST
    Client -- "WebSocket + JWT" --> WS
    REST --> Mongo
    WS --> Mongo
    WS -- "receiver offline" --> MQ
    MQ -- "on reconnect" --> WS
```

How a private message travels:

1. The client emits `privateMessage`.
2. The server saves the message in MongoDB with the status `sent`.
3. If the receiver is online, the message is delivered straight away and marked as `delivered`.
4. If the receiver is offline, the message goes to the RabbitMQ queue.
5. When the receiver reconnects, the server delivers the pending messages and marks them as `delivered`.

## Getting started

### With Docker (recommended)

This starts the API, MongoDB and RabbitMQ together:

```bash
git clone https://github.com/SergiSarrioV/realtime-chat-api.git
cd realtime-chat-api
docker compose up --build
```

- API: `http://localhost:8080`
- RabbitMQ dashboard: `http://localhost:15672` (user and password: `guest`)

### Without Docker

You need Node.js 20 or later, MongoDB and RabbitMQ running locally.

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev
```

### Main environment variables

| Variable | Description |
| --- | --- |
| `PORT` | HTTP port (`8080` in the example file) |
| `MONGODB_CNN` | MongoDB connection string |
| `SECRETORPRIVATEKEY` | Secret used to sign the JWTs |
| `RABBITMQ_URL` | RabbitMQ connection (default: `amqp://localhost`) |
| `CORS_ORIGINS` | Allowed origins, separated by commas. Always set it in production: if it is empty, every origin is allowed |

See [`.env.example`](.env.example) for the full list, including token lifetimes and the optional LiveKit settings.

## Tests

```bash
npm test               # 158 tests with Jest and Supertest
npm run test:coverage  # tests with a coverage report
```

The tests do not need MongoDB or RabbitMQ. GitHub Actions runs them on Node.js 20 and 22 for every pull request and every push to `main`.

## REST API

All routes start with `/api`. Routes marked 🔒 need the header `Authorization: Bearer <token>`.

### Authentication and users

| Method | Route | Description |
| --- | --- | --- |
| POST | `/users/register` | Create an account |
| POST | `/auth/login` | Log in |
| POST | `/auth/refresh` | Get a new access token with a refresh token |
| POST | `/auth/logout` | Revoke a refresh token |
| GET | `/auth` 🔒 | Renew the access token |
| PUT | `/users/update/:id` 🔒 | Update a user |
| DELETE | `/users/delete/:id` 🔒 | Delete a user |

### Contacts

| Method | Route | Description |
| --- | --- | --- |
| POST | `/add/contact` 🔒 | Add a contact by phone number |
| GET | `/add/contact/:id` 🔒 | List a user's contacts |
| GET | `/users/get_contacts` 🔒 | List your own contacts |
| DELETE | `/users/delete_contact/:user_id/:contact_id` 🔒 | Remove a contact |

### Companies and invitations

| Method | Route | Description |
| --- | --- | --- |
| POST | `/companies` 🔒 | Create a company and become its admin |
| GET | `/companies/me` 🔒 | Get your company |
| POST | `/invitations` 🔒 | Create an invitation (company admin) |
| GET | `/invitations` 🔒 | List invitations (company admin) |
| DELETE | `/invitations/:id` 🔒 | Revoke an invitation (company admin) |
| POST | `/invitations/accept` | Join a company with an invitation token |

### Rooms

`/api/groups` works as an alias of `/api/rooms`.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/rooms/all_groups` 🔒 | List rooms |
| POST | `/rooms/create_group` 🔒 | Create a room, within the plan limit |
| POST | `/rooms/add_user` 🔒 | Add a member (room admin) |
| GET | `/rooms/:roomId/members` 🔒 | List members |
| DELETE | `/rooms/:roomId/members/:userId` 🔒 | Remove a member (room admin) |
| PUT | `/rooms/:roomId/members/:userId/block` 🔒 | Block or unblock a member (room admin) |
| POST | `/rooms/:roomId/voice-token` 🔒 | Get a LiveKit token for push-to-talk |

### Messages, alerts, notifications and settings

| Method | Route | Description |
| --- | --- | --- |
| POST | `/messages/send` 🔒 | Save a message. Live delivery uses the socket event |
| GET | `/messages/between/:user1_id/:user2_id` 🔒 | Message history between two users |
| POST | `/alerts/create_alert` 🔒 | Create an alert |
| GET | `/alerts/get_alert/:id` 🔒 | Get an alert |
| PUT | `/alerts/update_alert/:id` 🔒 | Update an alert |
| DELETE | `/alerts/delete_alert/:id` 🔒 | Delete an alert |
| POST | `/notifications/create` 🔒 | Create a notification |
| GET | `/notifications/user/:user_id` 🔒 | List a user's notifications |
| PUT | `/notifications/read/:notification_id` 🔒 | Mark a notification as read |
| GET | `/settings/user/:user_id` 🔒 | Get a user's settings |
| PUT | `/settings/user/:user_id` 🔒 | Update a user's settings |

## Socket.IO events

Send the access token when you connect. The server registers the user and delivers any pending messages automatically.

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:8080", {
  query: { token: accessToken },
});

socket.on("privateMessage", ({ sender, message }) => {
  console.log(`${sender}: ${message}`);
});

socket.emit("registerGroup", { groupId });
socket.emit("groupMessage", { groupId, message: "Hello, team!" });
```

### Client to server

| Event | Payload | Description |
| --- | --- | --- |
| `privateMessage` | `{ receiver, message }` | Send a private message |
| `registerGroup` | `{ groupId }` | Join a room |
| `groupMessage` | `{ groupId, message }` | Send a message to a room |
| `sendAlert` | `{ userId, alertType, level }` | Send an alert to a user in your company |
| `sendNotification` | `{ userId, title, message }` | Send a notification to a user in your company |
| `requestFloor` | `{ groupId }` | Ask to speak (push-to-talk) |
| `releaseFloor` | `{ groupId }` | Stop speaking (push-to-talk) |

### Server to client

| Event | Payload | Description |
| --- | --- | --- |
| `connectedUsers` | `[userId, ...]` | Who is online in your company |
| `privateMessage` | `{ sender, receiver, message, timestamp, id? }` | New private message. `id` is included when it was delivered from the offline queue |
| `groupMessage` | `{ sender, groupId, message, timestamp }` | New room message |
| `messageSent` | `{ success, messageId?, groupId?, error? }` | Result of sending a message |
| `groupJoined` | `{ groupId }` | You joined a room |
| `userJoined` | `{ userId, groupId }` | Another user joined the room |
| `receiveAlert` | `{ alertType, level }` | New alert |
| `receiveNotification` | `{ title, message }` | New notification |
| `error` | `{ message }` | The action was not allowed or failed |
| `floorGranted` / `floorDenied` | `{ groupId, reason?, holder? }` | Answer to `requestFloor` |
| `floorTaken` / `floorIdle` / `floorRevoked` | `{ groupId, holder?, reason? }` | Push-to-talk status changes |

## Project structure

```text
index.js            Entry point
src/
├── config/         MongoDB, RabbitMQ, logger and plans
├── controllers/    Business logic for each REST module
├── helpers/        Tokens, invitations and plan rules
├── middlewares/    JWT, permissions, validation and rate limits
├── models/         Mongoose schemas
├── routes/         Endpoints and input validation
├── sockets/        Socket.IO gateway and event handlers
└── server.js       App setup
tests/              Unit and integration tests
```

## Design decisions

- **Identity never comes from the client.** The server reads the sender and the company from the authenticated user, so nobody can write as someone else or reach another company's rooms by changing a request.
- **Room access is one pure function.** `canAccessRoom` checks the company, the membership and whether the user is blocked. Every room event uses it, and it is easy to test.
- **Opaque tokens are stored as hashes.** A leaked database would not expose usable refresh tokens or invitations.
- **The app can be imported without side effects.** Database and socket connections start in a separate step, which keeps the tests fast.

## Known limitations

- Online status and push-to-talk turns are kept in memory, so the API runs as a single instance. Scaling out would need a shared store such as Redis.
- All offline messages share one queue. A queue per user would work better with many users.
- Room messages are delivered live but not saved, so offline members do not receive them.

## License

© 2025-2026 Sergi Sarrió. All rights reserved. The code is public so that you can read and review it, but it is not open source. See [LICENSE](LICENSE).
