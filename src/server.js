require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');
const { apiLimiter } = require('./middlewares/rate_limit');
const { notFoundHandler, errorHandler } = require('./middlewares/error_handler');
const logger = require('./config/logger');
const { dbConnection } = require('./config/database_config');
require('./config/rabbitmq');
const http = require('http');
const https = require('https');
const fs = require('fs');
const socketManager = require('./sockets/socketManager');



class Server {
    constructor() {
        this.app  = express();
        this.port = process.env.PORT;
        this.server = this.buildServer();

        this.paths = {
            login: '/api/auth',
            users: '/api/users',
            add_contacts: '/api/add/contact',
            messages: '/api/messages', 
            groups: '/api/groups',
            alerts: '/api/alerts',
            notifications: '/api/notifications',
            settings : '/api/settings',
            companies: '/api/companies',
            rooms: '/api/rooms',
            invitations: '/api/invitations',
        };

        this.middlewares();
        this.routes();
    }

    // Construye el servidor HTTP o HTTPS. HTTPS es OPCIONAL y solo se activa si hay
    // certificados (TLS_KEY_FILE + TLS_CERT_FILE, p.ej. de mkcert): lo necesita el
    // spike PTT porque iOS exige contexto seguro (https) para el micrófono
    // (getUserMedia) desde un dispositivo externo. Sin certificados -> HTTP normal,
    // así el flujo por defecto y los tests (que importan `app` sin escuchar) no cambian.
    buildServer() {
        const keyFile = process.env.TLS_KEY_FILE;
        const certFile = process.env.TLS_CERT_FILE;
        if (keyFile && certFile && fs.existsSync(keyFile) && fs.existsSync(certFile)) {
            this.protocol = 'https';
            return https.createServer(
                { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) },
                this.app
            );
        }
        this.protocol = 'http';
        return http.createServer(this.app);
    }

    // Arranca los servicios con efectos secundarios (Mongo, sockets) y escucha.
    // Separado del constructor para poder importar `app` en tests sin conectar nada.
    start() {
        this.database_connection();
        this.sockets();
        this.listen();
    }
        async database_connection(){
            await dbConnection();
        }

        // Middlewares
        middlewares(){
            logger.info("Middlewares loaded");

            // Cabeceras de seguridad
            this.app.use(helmet());

            // CORS restringido por entorno: define CORS_ORIGINS (lista separada por comas)
            // en producción. Sin esa variable, CORS queda ABIERTO (solo para desarrollo).
            const corsOrigins = process.env.CORS_ORIGINS;
            if (corsOrigins) {
                this.app.use(cors({ origin: corsOrigins.split(',').map(o => o.trim()) }));
            } else {
                logger.warn('CORS abierto a todos los orígenes (define CORS_ORIGINS en producción)');
                this.app.use(cors());
            }

            // Rate limiting general de la API (login/registro tienen un límite más estricto en sus rutas)
            this.app.use(apiLimiter);

            this.app.use(express.json());

            // Sanitización anti NoSQL injection: elimina claves con '$' o '.' de body/query/params
            this.app.use(mongoSanitize());

            this.app.use(express.static('public'));

            // Cliente del spike PTT servido desde el backend (dev). Necesita una CSP
            // propia y relajada SOLO para esta carpeta: el HTML carga socket.io/
            // livekit-client desde CDN, usa un <script> inline y abre señalización wss
            // con LiveKit — cosas que la CSP estricta de helmet (script-src 'self',
            // connect-src 'self') bloquea. Se acota a las respuestas de spike/ vía
            // setHeaders; la API conserva la CSP fuerte de helmet.
            this.app.use(express.static('spike', {
                setHeaders: (res) => {
                    res.setHeader('Content-Security-Policy', [
                        "default-src 'self'",
                        "script-src 'self' 'unsafe-inline' https://cdn.socket.io https://cdn.jsdelivr.net",
                        "style-src 'self' 'unsafe-inline'",
                        "connect-src 'self' https: wss:",
                        "media-src 'self' blob: mediastream:",
                        "worker-src 'self' blob:",
                        "img-src 'self' data:"
                    ].join('; '));
                }
            }));

            this.app.use(morgan('combined', {
                stream: {
                    write: message => logger.info(message.trim())
                }
            }));
        }

        routes(){
            this.app.use(this.paths.login, require('./routes/auth_routes'));
            this.app.use(this.paths.users, require('./routes/users_routes'));
            this.app.use(this.paths.add_contacts, require('./routes/add_contact_routes'));
            this.app.use(this.paths.groups, require('./routes/groups_routes'));
            this.app.use(this.paths.messages, require('./routes/messages_routes'));
            this.app.use(this.paths.alerts, require('./routes/alerts_routes'));
            this.app.use(this.paths.notifications, require('./routes/notifications_routes'));
            this.app.use(this.paths.settings, require('./routes/settings_routes'));
            this.app.use(this.paths.companies, require('./routes/company_routes'));
            // Alias de producto de /api/groups (mismos sub-paths); el rename real
            // del modelo Group -> Room queda diferido (ADR-006, decisión 3).
            this.app.use(this.paths.rooms, require('./routes/groups_routes'));
            this.app.use(this.paths.invitations, require('./routes/invitations_routes'));

            // 404 y manejador central de errores (deben ir al final de la cadena)
            this.app.use(notFoundHandler);
            this.app.use(errorHandler);
        }

        // Sockets
        sockets() {
            socketManager.init(this.server);
        }

        // Listen
        listen(){
            this.server.listen(this.port, () => {
                logger.info(`Server running on port: ${this.port} (${this.protocol})`);
                logger.info('RabbitMQ integration active');
            });
        }

    } 


module.exports = Server;
