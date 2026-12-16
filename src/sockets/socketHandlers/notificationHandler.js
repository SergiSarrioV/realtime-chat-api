const logger = require('../../config/logger');

module.exports = {
    handleNotification: (socket, io, { userId, title, message }) => {
        logger.info(`Notificación para ${userId}: ${title} - ${message}`);
        io.to(userId).emit('receiveNotification', { title, message });
    }
};

