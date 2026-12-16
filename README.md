# realtime-chat-api

[![CI](https://github.com/SergiSarrioV/realtime-chat-api/actions/workflows/ci.yml/badge.svg)](https://github.com/SergiSarrioV/realtime-chat-api/actions/workflows/ci.yml)

> Backend genérico y reutilizable para aplicaciones de **chat y mensajería en tiempo real**.

`realtime-chat-api` es una base lista para construir productos de comunicación: chat 1‑a‑1,
mensajería de grupo, presencia de usuarios y **entrega garantizada de mensajes a usuarios
desconectados**. Combina una API REST (Express) con comunicación en tiempo real (Socket.IO)
y una cola de mensajes (RabbitMQ) para no perder ningún mensaje aunque el destinatario esté
offline.

Está pensado como punto de partida reutilizable: la lógica de dominio (usuarios, grupos,
mensajes, alertas, notificaciones y ajustes) está separada por capas, de modo que puedes
adaptarlo a distintos casos de uso (mensajería social, coordinación de equipos, push‑to‑talk,
soporte, etc.).

---

## Tabla de contenidos

- [Características](#características)
- [Arquitectura](#arquitectura)
- [Stack tecnológico](#stack-tecnológico)
- [Requisitos previos](#requisitos-previos)
- [Instalación](#instalación)
- [Variables de entorno](#variables-de-entorno)
- [Ejecución](#ejecución)
- [Estructura del proyecto](#estructura-del-proyecto)
- [API REST](#api-rest)
- [Eventos de Socket.IO](#eventos-de-socketio)
- [Entrega de mensajes offline](#entrega-de-mensajes-offline)
- [Modelos de datos](#modelos-de-datos)
- [Licencia](#licencia)

---

## Características

- 🔐 **Autenticación JWT** en la API REST y en las conexiones de socket.
- 💬 **Mensajería en tiempo real** 1‑a‑1 y de grupo con Socket.IO.
- 🟢 **Presencia**: registro de usuarios conectados y notificación a los demás en tiempo real.
- 📨 **Entrega offline garantizada**: los mensajes a usuarios desconectados se encolan en
  RabbitMQ y se entregan automáticamente al reconectarse.
- 🗂️ **Módulos de dominio** listos: usuarios, contactos, grupos, mensajes, alertas,
  notificaciones y ajustes.
- 🧱 **Arquitectura por capas** (rutas → controladores → modelos) fácil de extender.
- 📋 **Validación de entrada** con `express-validator` y **logging** con Winston + Morgan.

---

## Arquitectura

```mermaid
flowchart LR
    Client["Cliente\n(web / móvil)"]

    subgraph API["realtime-chat-api"]
        REST["API REST\n(Express)"]
        WS["Socket.IO\n(tiempo real)"]
    end

    Mongo[("MongoDB")]
    MQ[["RabbitMQ\ncola offlineMessages"]]

    Client -- "HTTP (JWT)" --> REST
    Client -- "WebSocket (JWT)" --> WS
    REST --> Mongo
    WS --> Mongo
    WS -- "destinatario offline" --> MQ
    MQ -- "al reconectar" --> WS
```

**Flujo de un mensaje privado:**

1. El cliente emite `privateMessage` por el socket.
2. El servidor persiste el mensaje en MongoDB con estado `sent`.
3. Si el destinatario está **conectado**, se le entrega directamente y el mensaje pasa a
   `delivered`.
4. Si está **desconectado**, el mensaje se publica en la cola `offlineMessages` de RabbitMQ.
5. Cuando el destinatario se reconecta, el servidor consume su cola y le entrega los mensajes
   pendientes.

---

## Stack tecnológico

| Área                | Tecnología                        |
| ------------------- | --------------------------------- |
| Servidor HTTP / API | Express 4                         |
| Tiempo real         | Socket.IO                         |
| Base de datos       | MongoDB + Mongoose                |
| Cola de mensajes    | RabbitMQ (`amqplib`)              |
| Autenticación       | JWT (`jsonwebtoken`) + `bcryptjs` |
| Validación          | `express-validator`               |
| Logging             | Winston + Morgan                  |

---

## Requisitos previos

- **Node.js** 18 o superior
- **MongoDB** en ejecución
- **RabbitMQ** en ejecución

---

## Instalación

### Opción rápida: Docker (recomendada)

Levanta la API, MongoDB y RabbitMQ con un solo comando:

```bash
git clone https://github.com/SergiSarrioV/realtime-chat-api.git
cd realtime-chat-api
docker compose up --build
```

La API queda en `http://localhost:8080` y el panel de RabbitMQ en `http://localhost:15672`
(usuario y contraseña `guest`).

### Opción manual

Necesitas Node.js 20 o superior, MongoDB y RabbitMQ en local.

```bash
git clone https://github.com/SergiSarrioV/realtime-chat-api.git
cd realtime-chat-api
npm install
cp .env.example .env   # y rellena los valores
```

---

## Variables de entorno

Todas están documentadas en [`.env.example`](.env.example). Las imprescindibles:

| Variable | Para qué sirve |
|---|---|
| `PORT` | Puerto del servidor HTTP (8080) |
| `MONGODB_CNN` | Cadena de conexión de MongoDB |
| `SECRETORPRIVATEKEY` | Secreto para firmar los JWT |
| `RABBITMQ_URL` | Conexión a RabbitMQ (por defecto `amqp://localhost`) |
| `CORS_ORIGINS` | Orígenes permitidos; obligatorio en producción |

---

## Ejecución

```bash
npm run dev            # Desarrollo con recarga automática (nodemon)
npm start              # Producción
npm test               # 141 tests con Jest + Supertest
npm run test:coverage  # Tests con informe de cobertura
```

Los tests no necesitan MongoDB ni RabbitMQ: se ejecutan en CI con GitHub Actions en cada push.

---

## Estructura del proyecto

```
src/
├── config/          # Conexión a MongoDB, RabbitMQ y configuración del logger
├── controllers/     # Lógica de negocio de cada módulo REST
├── routes/          # Definición de endpoints y validaciones
├── models/          # Esquemas de Mongoose
├── middlewares/     # Validación de JWT y de campos
├── sockets/         # Gestor de sockets y handlers en tiempo real
│   └── socketHandlers/   # chat, alertas y notificaciones
├── helpers/         # Utilidades (generación de JWT)
└── server.js        # Configuración de la app, middlewares, rutas y sockets
index.js             # Punto de entrada
```

---

## API REST

Todas las rutas cuelgan del prefijo `/api`. Las marcadas con 🔒 requieren la cabecera
`Authorization: Bearer <token>`.

### Autenticación — `/api/auth`

| Método | Ruta      | Descripción                     |
| ------ | --------- | ------------------------------- |
| POST   | `/login`  | Iniciar sesión y obtener un JWT |
| GET    | `/` 🔒    | Renovar el token                |

### Usuarios — `/api/users`

| Método | Ruta                                    | Descripción                    |
| ------ | --------------------------------------- | ------------------------------ |
| GET    | `/all_contacts`                         | Listar usuarios (paginado)     |
| POST   | `/register`                             | Registrar un nuevo usuario     |
| GET    | `/get_contacts` 🔒                      | Obtener contactos del usuario  |
| PUT    | `/update/:id`                           | Actualizar un usuario          |
| DELETE | `/delete_contact/:user_id/:contact_id`  | Eliminar un contacto           |
| DELETE | `/delete/:id`                           | Eliminar un usuario            |

### Contactos — `/api/add/contact`

| Método | Ruta    | Descripción                        |
| ------ | ------- | ---------------------------------- |
| POST   | `/` 🔒  | Añadir un contacto por teléfono    |
| GET    | `/:id` 🔒 | Obtener los contactos de un usuario |

### Grupos — `/api/groups`

| Método | Ruta            | Descripción                |
| ------ | --------------- | -------------------------- |
| GET    | `/all_groups`   | Listar todos los grupos    |
| POST   | `/create_group` | Crear un grupo             |
| POST   | `/add_user`     | Añadir un usuario a un grupo |

### Mensajes — `/api/messages`

| Método | Ruta                              | Descripción                        |
| ------ | --------------------------------- | ---------------------------------- |
| POST   | `/send`                           | Enviar un mensaje                  |
| GET    | `/between/:user1_id/:user2_id`    | Historial entre dos usuarios       |

### Alertas — `/api/alerts`

| Método | Ruta                  | Descripción           |
| ------ | --------------------- | --------------------- |
| GET    | `/get_alert/:id` 🔒   | Obtener una alerta    |
| POST   | `/create_alert` 🔒    | Crear una alerta      |
| PUT    | `/update_alert/:id` 🔒 | Actualizar una alerta |
| DELETE | `/delete_alert/:id` 🔒 | Eliminar una alerta   |

### Notificaciones — `/api/notifications`

| Método | Ruta                     | Descripción                       |
| ------ | ------------------------ | --------------------------------- |
| POST   | `/create`                | Crear una notificación            |
| GET    | `/user/:user_id`         | Notificaciones de un usuario      |
| PUT    | `/read/:notification_id` | Marcar como leída                 |

### Ajustes — `/api/settings`

| Método | Ruta              | Descripción                     |
| ------ | ----------------- | ------------------------------- |
| GET    | `/user/:user_id`  | Obtener los ajustes de un usuario |
| PUT    | `/user/:user_id`  | Actualizar los ajustes          |

---

## Eventos de Socket.IO

La conexión se autentica pasando el JWT en el *query* del handshake:

```js
const socket = io("http://localhost:8080", {
  query: { token: "<JWT>" }
});
```

### Eventos que emite el cliente

| Evento           | Payload                              | Descripción                          |
| ---------------- | ------------------------------------ | ------------------------------------ |
| `register`       | `{ userId }`                         | Registrar manualmente al usuario     |
| `registerGroup`  | `{ groupId, userId }`                | Unirse a la sala de un grupo         |
| `privateMessage` | `{ sender, receiver, message }`      | Enviar un mensaje privado            |
| `groupMessage`   | `{ sender, groupId, message }`       | Enviar un mensaje a un grupo         |

### Eventos que emite el servidor

| Evento            | Payload                                          | Descripción                                |
| ----------------- | ------------------------------------------------ | ------------------------------------------ |
| `connectedUsers`  | `[userId, ...]`                                  | Lista actualizada de usuarios conectados   |
| `privateMessage`  | `{ sender, receiver, message, timestamp, id }`   | Mensaje privado entrante                   |
| `groupMessage`    | `{ sender, groupId, message, timestamp }`        | Mensaje de grupo entrante                  |
| `messageSent`     | `{ success, messageId }`                         | Confirmación de envío                      |
| `groupJoined`     | `{ groupId }`                                    | Confirmación de unión a un grupo           |
| `userJoined`      | `{ userId, groupId }`                            | Un usuario se unió al grupo                |

---

## Entrega de mensajes offline

Uno de los puntos fuertes del proyecto es que **ningún mensaje se pierde** aunque el
destinatario esté desconectado:

- Los mensajes a usuarios offline se publican en la cola **`offlineMessages`** de RabbitMQ,
  declarada como *durable* (sobrevive a reinicios del broker) y con mensajes *persistent*.
- Al reconectarse un usuario, el servidor crea un consumidor exclusivo para él, entrega los
  mensajes que le corresponden y los marca como `delivered` en la base de datos.
- La conexión con RabbitMQ se **reintenta automáticamente** si el broker no está disponible.

---

## Modelos de datos

Esquemas principales (Mongoose):

- **User** — `name`, `email`, `phone`, `password`, `profile_picture`, `status`, `contacts[]`
  (con `muted` / `blocked` / `favorite`).
- **Message** — `sender_id`, `receiver_id`, `content`, `message_type`
  (`text` | `voice` | `image` | `video` | `location`), `location_data`, `status`
  (`sent` | `delivered` | `read`).
- **Group** — `name`, `admin_id`, `members[]` (con `role` y `muted`).
- **Alert** — nivel, tipo y acciones (vibración, sonido, popup) asociadas a un evento.
- **Notification** — `user_id`, `type` (`message` | `alert` | `reminder`), `read`.
- **Setting** — preferencias de notificaciones y privacidad del usuario.
- **Location** — coordenadas (`latitude`, `longitude`, `accuracy`, `speed`) entre usuarios.

---

## Licencia

MIT. Consulta [LICENSE](LICENSE).
