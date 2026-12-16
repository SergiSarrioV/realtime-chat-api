const logger = require('../../config/logger');

module.exports = {
    handleAlert: (socket, io, { userId, alertType, level }) => {
        logger.info(`Alerta de tipo ${alertType} con nivel ${level} para 
usuario ${userId}`);
        io.to(userId).emit('receiveAlert', { alertType, level });
    }
};

