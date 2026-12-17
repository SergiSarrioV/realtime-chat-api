const logger = require('../../config/logger');
const { isSameCompany } = require('../sameCompany');

module.exports = {
    handleAlert: async (socket, io, data) => {
        try {
            const { userId, alertType, level } = data;

            // Aislamiento de tenant: solo se avisa a usuarios de la misma empresa.
            if (!(await isSameCompany(socket, userId))) {
                logger.info(`Alerta de ${socket.userId} para ${userId} rechazada (no autorizado)`);
                return socket.emit('error', { message: 'No autorizado para este usuario' });
            }

            logger.info(`Alerta de tipo ${alertType} con nivel ${level} para usuario ${userId}`);
            io.to(userId).emit('receiveAlert', { alertType, level });
        } catch (error) {
            logger.error(`Error al enviar alerta: ${error?.message || error}`);
            socket.emit('error', { message: 'Error al enviar la alerta' });
        }
    }
};
