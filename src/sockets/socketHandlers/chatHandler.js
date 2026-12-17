const logger = require('../../config/logger');
const Message = require('../../models/message');
const Group = require('../../models/group');
const { getChannel } = require('../../config/rabbitmq');
const { canAccessRoom } = require('../socketAuth');

module.exports = {
    // Función para manejar el registro de usuarios
    handleRegister: (socket, io, data, connectedUsers) => {
        const { userId } = data;
        
        if (!userId) {
            logger.error("Error: userId no proporcionado en el evento register");
            return;
        }
        
        // La verificación de mensajes pendientes ahora se hace en socketManager.js
        // Esto evita duplicación y asegura que solo haya un consumidor por usuario
        logger.info(`Registro de usuario ${userId} procesado. Mensajes pendientes verificados en socketManager.`);
    },
    
    // Función para manejar el envío de mensajes privados
    handlePrivateMessage: async (socket, io, data, connectedUsers) => {
        try {
            const { receiver, message } = data;
            // El remitente es el usuario del token (socket.userId), NO un id del payload:
            // así nadie puede enviar mensajes en nombre de otro.
            const sender = socket.userId;
            logger.info(`Manejando mensaje privado de ${sender} para ${receiver}`);
            
            // Verificar que los parámetros necesarios estén presentes
            if (!sender || !receiver || !message) {
                throw new Error("Faltan parámetros obligatorios (receiver, message)");
            }
            
            // Crear y guardar el mensaje en la base de datos
            const newMessage = new Message({
                sender_id: sender,
                receiver_id: receiver,
                content: message,
                message_type: 'text',
                status: 'sent'
            });
            
            await newMessage.save();
            logger.info(`Mensaje guardado en la base de datos con ID ${newMessage._id}`);
            
            // Verificar si el receptor está conectado
            if (!connectedUsers) {
                logger.error("Error: connectedUsers no está definido");
                throw new Error("connectedUsers no está definido");
            }
            
            const receiverSocketId = connectedUsers[receiver];
            logger.info(`Receptor ${receiver} socket ID: ${receiverSocketId || 'No conectado'}`);
            
            if (receiverSocketId) {
                // Si el receptor está conectado, envía el mensaje directamente
                logger.info(`Usuario ${receiver} está online. Enviando mensaje directamente.`);
                io.to(receiverSocketId).emit('privateMessage', {
                    sender,
                    receiver,
                    message,
                    timestamp: new Date()
                });
                
                // Actualizar estado del mensaje a entregado
                await Message.findByIdAndUpdate(newMessage._id, { status: 'delivered' });
                logger.info(`Mensaje ${newMessage._id} marcado como entregado`);
            } else {
                // Si el receptor no está conectado, envía el mensaje a RabbitMQ
                const channel = getChannel();
                if (channel) {
                    logger.info(`Usuario ${receiver} está offline. Enviando mensaje a RabbitMQ.`);
                    
                    try {
                        // Asegurar que la cola existe
                        channel.assertQueue('offlineMessages', { 
                            durable: true // La cola persistirá si el servidor se reinicia
                        });

                        // Preparar mensaje para RabbitMQ
                        let messageForQueue;
                        
                        // Convertir el documento Mongoose a un objeto plano para evitar errores
                        try {
                            if (typeof newMessage.toJSON === 'function') {
                                messageForQueue = newMessage.toJSON();
                            } else if (typeof newMessage.toObject === 'function') {
                                messageForQueue = newMessage.toObject();
                            } else {
                                messageForQueue = { ...newMessage };
                            }
                            
                            // Asegurar que el ID es una cadena
                            if (messageForQueue._id) {
                                if (typeof messageForQueue._id.toString === 'function') {
                                    messageForQueue._id = messageForQueue._id.toString();
                                }
                            }
                        } catch (err) {
                            logger.error(`Error al serializar mensaje para RabbitMQ: ${err?.message || err}`);
                            // Crear un objeto plano como fallback
                            messageForQueue = {
                                _id: newMessage._id.toString(),
                                sender_id: sender,
                                receiver_id: receiver,
                                content: message,
                                message_type: 'text',
                                status: 'sent',
                                createdAt: new Date()
                            };
                        }
    
                        // Enviar mensaje a la cola
                        channel.sendToQueue('offlineMessages', Buffer.from(JSON.stringify(messageForQueue)), {
                            persistent: true // El mensaje persistirá si RabbitMQ se reinicia
                        });
                        logger.info(`Mensaje enviado a RabbitMQ para entrega posterior`);
                    } catch (err) {
                        logger.error(`Error al publicar en RabbitMQ: ${err?.message || err}`);
                        throw new Error('Error al almacenar mensaje para entrega posterior');
                    }
                } else {
                    logger.error('No se pudo obtener el canal de RabbitMQ');
                    throw new Error('Servicio de mensajería offline no disponible');
                }
            }
            
            // Confirmar al remitente que el mensaje fue enviado
            socket.emit('messageSent', {
                success: true,
                messageId: newMessage._id
            });
            
        } catch (error) {
            logger.error(`Error al enviar mensaje privado: ${error?.message || error}`);
            socket.emit('messageSent', {
                success: false,
                error: 'Error al enviar el mensaje'
            });
        }
    },
    
    // Función para manejar el registro (join) a una sala
    handleRegisterGroup: async (socket, io, data) => {
        try {
            const { groupId } = data;
            // La identidad viene del token (socket.userId), NO del payload del cliente.
            const userId = socket.userId;
            logger.info(`Usuario ${userId} solicita unirse a la sala ${groupId}`);

            // Aislamiento de tenant + membresía + bloqueo (S7): solo se une si la sala
            // es de SU empresa y es miembro no bloqueado.
            const group = await Group.findById(groupId);
            if (!canAccessRoom(group, userId, socket.companyId)) {
                logger.info(`Join a la sala ${groupId} rechazado para ${userId} (no autorizado)`);
                return socket.emit('error', { message: 'No autorizado en esta sala' });
            }

            socket.join(groupId);
            socket.emit('groupJoined', { groupId });
            socket.to(groupId).emit('userJoined', { userId, groupId });

        } catch (error) {
            logger.error(`Error al registrar grupo: ${error?.message || error}`);
            socket.emit('error', { message: 'Error al registrar en el grupo' });
        }
    },
    
    // Función para manejar el envío de mensajes a una sala
    handleGroupMessage: async (socket, io, data) => {
        try {
            const { groupId, message } = data;
            // El remitente es el usuario del token, NO un id del payload.
            const sender = socket.userId;
            logger.info(`Mensaje de grupo de ${sender} para ${groupId}: ${message}`);

            // Aislamiento de tenant + membresía + bloqueo (S7): solo emite si la sala
            // es de SU empresa y es miembro no bloqueado.
            const group = await Group.findById(groupId);
            if (!canAccessRoom(group, sender, socket.companyId)) {
                logger.info(`Mensaje a la sala ${groupId} rechazado para ${sender} (no autorizado)`);
                return socket.emit('messageSent', { success: false, error: 'No autorizado en esta sala' });
            }

            // Enviar mensaje a los demás miembros de la sala (excepto el remitente).
            socket.to(groupId).emit('groupMessage', {
                sender,
                groupId,
                message,
                timestamp: new Date()
            });

            socket.emit('messageSent', { success: true, groupId });

        } catch (error) {
            logger.error(`Error al enviar mensaje de grupo: ${error?.message || error}`);
            socket.emit('messageSent', {
                success: false,
                error: 'Error al enviar el mensaje de grupo'
            });
        }
    }
};