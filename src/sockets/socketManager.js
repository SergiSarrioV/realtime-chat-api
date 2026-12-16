const logger = require('../config/logger');
const chatSockets = require('./chatSockets');
const alertSockets = require('./alertSockets');
const notificationSockets = require('./notificationSockets');
const floorSockets = require('./floorSockets');
const { getChannel } = require('../config/rabbitmq');
const jwt = require('jsonwebtoken');
const Message = require('../models/message');
const User = require('../models/user');

let io;
const connectedUsers = {}; // userId -> socketId
const activeConsumers = {}; // userId -> consumerTag (RabbitMQ)
const userCompany = {};     // userId -> companyId (para acotar la presencia por empresa)

// Difunde la lista de usuarios conectados SOLO a los sockets de la misma empresa
// (antes se hacía io.emit global -> fuga de presencia cross-tenant, Sprint 2 S7).
function broadcastPresence(companyId) {
    const users = Object.keys(connectedUsers).filter((uid) => userCompany[uid] === companyId);
    io.to(`company:${companyId}`).emit('connectedUsers', users);
}

// Función para procesar mensajes pendientes de un usuario
function processPendingMessages(socket, userId) {
    // Cancelar consumidor existente si lo hay
    if (activeConsumers[userId]) {
        try {
            const channel = getChannel();
            if (channel) {
                channel.cancel(activeConsumers[userId]);
                logger.info(`Consumidor anterior cancelado para usuario ${userId}`);
            }
        } catch (error) {
            logger.error(`Error al cancelar consumidor para ${userId}: ${error?.message || error}`);
        }
        delete activeConsumers[userId];
    }

    const channel = getChannel();
    if (!channel) {
        logger.warn(`No se pudo obtener el canal de RabbitMQ para verificar mensajes pendientes de ${userId}`);
        return;
    }

    logger.info(`Procesando mensajes pendientes para el usuario ${userId}`);
    
    // Asegurar que la cola existe
    channel.assertQueue('offlineMessages', { 
        durable: true // La cola persistirá si el servidor se reinicia
    });
    
    // Variable para contar mensajes procesados
    let processedCount = 0;
    
    // Crear un consumidor con un tag único
    const consumerTag = `consumer-${userId}-${Date.now()}`;
    
    // Almacenar el consumidor en el registro
    activeConsumers[userId] = consumerTag;
    
    // Consumir mensajes con un timeout para evitar bloqueos
    channel.consume('offlineMessages', (msg) => {
        if (msg === null) return;
        
        try {
            const message = JSON.parse(msg.content.toString());
            logger.info(`[RabbitMQ] Evaluando mensaje para ${message.receiver_id}`);

            // Verificar si el mensaje es para este usuario
            if (message.receiver_id === userId) {
                processedCount++;
                logger.info(`[RabbitMQ] Entregando mensaje pendiente #${processedCount} a ${userId}`);
                
                // Extraer el contenido del mensaje correctamente
                const content = message.content || message.message || "";
                
                // Enviar mensaje al usuario
                socket.emit('privateMessage', {
                    sender: message.sender_id,
                    receiver: message.receiver_id,
                    message: content,
                    timestamp: message.createdAt || new Date(),
                    id: message._id
                });
                
                // Actualizar estado del mensaje en la base de datos
                if (message._id) {
                    Message.findByIdAndUpdate(message._id, { status: 'delivered' })
                        .then(() => logger.info(`Mensaje ${message._id} marcado como entregado`))
                        .catch(err => logger.error(`Error al actualizar estado del mensaje: ${err?.message || err}`));
                }

                // Confirmar procesamiento
                channel.ack(msg);
                logger.info(`[RabbitMQ] Mensaje entregado y confirmado para ${userId}`);
            } else {
                // Si el mensaje no es para este usuario, devuélvelo a la cola
                channel.nack(msg, false, true);
                logger.info(`[RabbitMQ] Mensaje devuelto a la cola (destinatario: ${message.receiver_id})`);
            }
        } catch (error) {
            logger.error(`[RabbitMQ] Error al procesar mensaje: ${error?.message || error}`);
            // En caso de error, confirmamos el mensaje para que no bloquee la cola
            channel.ack(msg);
        }
    }, { 
        noAck: false,          // Requerir confirmación manual
        consumerTag: consumerTag // Tag único para este consumidor
    });
    
    // Verificar después de un tiempo si se procesaron mensajes
    setTimeout(() => {
        if (processedCount === 0) {
            logger.info(`[RabbitMQ] No se encontraron mensajes pendientes para ${userId}`);
        } else {
            logger.info(`[RabbitMQ] Total de mensajes entregados a ${userId}: ${processedCount}`);
        }
    }, 3000);
}

module.exports = {
    init: (server) => {
        io = require('socket.io')(server);
        
        // Middleware para validar JWT en la conexión WebSocket. Además del userId,
        // resuelve el companyId del usuario desde BD (una consulta por conexión) para
        // acotar presencia y salas por empresa. El tenant NO viaja en el token
        // (ADR-006 / ADR-005): se deriva de req.user aquí también.
        io.use(async (socket, next) => {
            const token = socket.handshake.query.token;
            if (!token) {
                logger.info('Conexión de socket rechazada: no se proporcionó token');
                return next(new Error('Authentication error - No token provided'));
            }

            try {
                const decoded = jwt.verify(token, process.env.SECRETORPRIVATEKEY);
                const user = await User.findById(decoded.uid).select('company_id');
                if (!user) {
                    return next(new Error('Authentication error - user not found'));
                }
                socket.userId = decoded.uid;
                socket.companyId = user.company_id ? String(user.company_id) : null;
                logger.info(`Socket authenticated for user ID: ${socket.userId} (company ${socket.companyId})`);
                next();
            } catch (err) {
                logger.info(`Conexión de socket rechazada: token inválido: ${err.message}`);
                return next(new Error('Authentication error - Invalid token'));
            }
        });
        
        io.on('connection', (socket) => {
            logger.info(`Usuario conectado: ${socket.id}`);

            // IMPORTANTE: Registrar automáticamente al usuario usando el ID del token
            const userId = socket.userId; // Este ID viene del middleware de autenticación
            
            if (userId) {
                connectedUsers[userId] = socket.id;
                userCompany[userId] = socket.companyId;
                // Unir el socket a una room con su propio userId para que las alertas y
                // notificaciones dirigidas con io.to(userId) lleguen de verdad (antes nadie hacía join).
                socket.join(userId);
                // Room de empresa: acota la presencia (y futuros broadcasts) al tenant.
                socket.join(`company:${socket.companyId}`);
                logger.info(`Usuario registrado automáticamente: ${userId} con socket ID: ${socket.id}`);

                // Presencia acotada a la empresa (ya no se difunde a todos)
                broadcastPresence(socket.companyId);

                // Procesar mensajes pendientes
                processPendingMessages(socket, userId);
            }

            // Evento 'register' (compatibilidad): la identidad proviene SIEMPRE del
            // token verificado (socket.userId), NUNCA del payload del cliente, para evitar
            // que un cliente se registre como otro usuario y drene su cola offline.
            socket.on('register', () => {
                const authUserId = socket.userId;
                if (!authUserId) {
                    logger.info('⚠️ Evento register recibido sin usuario autenticado');
                    return;
                }

                connectedUsers[authUserId] = socket.id;
                userCompany[authUserId] = socket.companyId;
                socket.join(authUserId);
                socket.join(`company:${socket.companyId}`);
                logger.info(`Usuario registrado (auth): ${authUserId} con socket ID: ${socket.id}`);

                // Presencia acotada a la empresa
                broadcastPresence(socket.companyId);

                // Procesar mensajes pendientes
                processPendingMessages(socket, authUserId);
            });

            // Manejar la desconexión del usuario
            socket.on('disconnect', () => {
                const userId = socket.userId || Object.keys(connectedUsers).find(id => connectedUsers[id] === socket.id);
                
                if (userId) {
                    const companyId = userCompany[userId];
                    delete connectedUsers[userId];
                    delete userCompany[userId];

                    // Cancelar consumidor si existe
                    if (activeConsumers[userId]) {
                        try {
                            const channel = getChannel();
                            if (channel) {
                                channel.cancel(activeConsumers[userId]);
                                logger.info(`Consumidor cancelado para usuario desconectado ${userId}`);
                            }
                        } catch (error) {
                            logger.error(`Error al cancelar consumidor para ${userId}: ${error?.message || error}`);
                        }
                        delete activeConsumers[userId];
                    }

                    logger.info(`Usuario desconectado: ${userId}`);
                    // Presencia acotada a la empresa
                    broadcastPresence(companyId);
                }
            });

            // Registrar eventos de chat, alertas, notificaciones y floor control PTT
            chatSockets(socket, io, connectedUsers); // Pasar connectedUsers como tercer parámetro
            alertSockets(socket, io);
            notificationSockets(socket, io);
            floorSockets(socket, io);
        });
    },
    get io() {
        return io;
    },
    get connectedUsers() {
        return connectedUsers;
    }
};