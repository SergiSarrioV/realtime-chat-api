const logger = require('../../config/logger');
const { isSameCompany } = require('../sameCompany');

module.exports = {
    handleNotification: async (socket, io, data) => {
        try {
            const { userId, title, message } = data;

            // Aislamiento de tenant: solo se avisa a usuarios de la misma empresa.
            if (!(await isSameCompany(socket, userId))) {
                logger.info(`Notificación de ${socket.userId} para ${userId} rechazada (no autorizado)`);
                return socket.emit('error', { message: 'No autorizado para este usuario' });
            }

            logger.info(`Notificación para ${userId}: ${title}`);
            io.to(userId).emit('receiveNotification', { title, message });
        } catch (error) {
            logger.error(`Error al enviar notificación: ${error?.message || error}`);
            socket.emit('error', { message: 'Error al enviar la notificación' });
        }
    }
};
