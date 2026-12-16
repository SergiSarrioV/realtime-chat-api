const logger = require('../config/logger');
const floorHandler = require('./socketHandlers/floorHandler');

// Listeners del floor control PTT (spike ADR-008), misma factoría que
// chatSockets/alertSockets: socketManager los registra por conexión.
module.exports = (socket, io) => {

    // Pedir la palabra en una sala
    socket.on('requestFloor', (data) => {
        logger.info(`Evento 'requestFloor' recibido`);
        floorHandler.handleRequestFloor(socket, io, data);
    });

    // Soltar la palabra
    socket.on('releaseFloor', (data) => {
        logger.info(`Evento 'releaseFloor' recibido`);
        floorHandler.handleReleaseFloor(socket, io, data);
    });

    // Liberar los floors del usuario al desconectar
    socket.on('disconnect', () => {
        floorHandler.handleDisconnect(socket, io);
    });
};
