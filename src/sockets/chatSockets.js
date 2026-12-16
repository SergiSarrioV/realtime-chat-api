const logger = require('../config/logger');
const chatHandler = require('./socketHandlers/chatHandler');

module.exports = (socket, io, connectedUsers) => {
    logger.info(`Socket conectado: ${socket.id} - Escuchando eventos`);

    // Registrar un usuario
    socket.on('register', (data) => {
        logger.info(`Evento 'register' recibido`);
        chatHandler.handleRegister(socket, io, data, connectedUsers);
    });

    // Registrar un grupo
    socket.on('registerGroup', (data) => {
        logger.info(`Evento 'registerGroup' recibido`);
        chatHandler.handleRegisterGroup(socket, io, data);
    });

    // Enviar mensajes privados
    socket.on('privateMessage', (data) => {
        logger.info(`Evento 'privateMessage' recibido`);
        chatHandler.handlePrivateMessage(socket, io, data, connectedUsers);
    });

    // Enviar mensajes en grupo
    socket.on('groupMessage', (data) => {
        logger.info(`Evento 'groupMessage' recibido`);
        chatHandler.handleGroupMessage(socket, io, data);
    });
};