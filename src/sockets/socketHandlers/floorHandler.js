const logger = require('../../config/logger');
const Group = require('../../models/group');
const { canAccessRoom } = require('../socketAuth');
const floorControl = require('../floorControl');

// Floor control PTT (spike ADR-008): pedir/soltar la palabra en una sala.
// La identidad viene SIEMPRE del token (socket.userId/socket.companyId), nunca
// del payload, y pedir la palabra se autoriza con canAccessRoom (tenant +
// membresía + NO bloqueado), igual que registerGroup/groupMessage (S7).

// Tiempo máximo de palabra en ms antes de revocar el floor automáticamente
// (patrón MCPTT: límite de transmisión; evita que un botón atascado deje la sala
// muda). Configurable con FLOOR_MAX_HOLD_MS; por defecto 30s.
const maxHoldMs = () => Number(process.env.FLOOR_MAX_HOLD_MS) || 30000;

const holdTimers = {}; // roomId -> Timeout del turno en curso

const clearHoldTimer = (roomId) => {
    if (holdTimers[roomId]) {
        clearTimeout(holdTimers[roomId]);
        delete holdTimers[roomId];
    }
};

module.exports = {
    // Solicita la palabra en una sala. Responde al solicitante con floorGranted o
    // floorDenied; si concede, avisa al resto de la sala con floorTaken.
    handleRequestFloor: async (socket, io, data) => {
        try {
            const { groupId } = data || {};
            const userId = socket.userId;

            // Misma autorización que la mensajería de sala (S7). Cuesta una consulta
            // por pulsación: es lo que hace efectivo el bloqueo de S6 en tiempo real.
            const group = await Group.findById(groupId);
            if (!canAccessRoom(group, userId, socket.companyId)) {
                logger.info(`Floor denegado en la sala ${groupId} para ${userId} (no autorizado)`);
                return socket.emit('floorDenied', { groupId, reason: 'No autorizado en esta sala' });
            }

            // Si el socket desconectó durante la consulta, su listener de disconnect ya
            // corrió: no conceder el floor a un socket muerto (dejaría la sala ocupada
            // hasta la revocación por tiempo).
            if (!socket.connected) return;

            const roomId = String(groupId);
            const result = floorControl.requestFloor(roomId, userId, socket.id);
            if (!result.granted) {
                return socket.emit('floorDenied', { groupId, reason: 'Canal ocupado', holder: result.holder });
            }

            // Revocación automática al agotar el tiempo máximo de palabra.
            clearHoldTimer(roomId);
            holdTimers[roomId] = setTimeout(() => {
                delete holdTimers[roomId];
                if (floorControl.releaseFloor(roomId, userId)) {
                    logger.info(`Floor revocado en la sala ${roomId} a ${userId} (tiempo máximo de palabra)`);
                    socket.emit('floorRevoked', { groupId, reason: 'Tiempo máximo de palabra' });
                    io.to(roomId).emit('floorIdle', { groupId });
                }
            }, maxHoldMs());

            logger.info(`Floor concedido en la sala ${roomId} a ${userId}`);
            socket.emit('floorGranted', { groupId });
            // floorTaken llega a los sockets unidos a la room (registerGroup previo).
            socket.to(roomId).emit('floorTaken', { groupId, holder: userId });

        } catch (error) {
            logger.error(`Error al solicitar el floor: ${error?.message || error}`);
            socket.emit('floorDenied', { groupId: data?.groupId, reason: 'Error al solicitar la palabra' });
        }
    },

    // Suelta la palabra. Solo el poseedor puede soltarla (identidad del token),
    // así que no hace falta volver a consultar la BD.
    handleReleaseFloor: (socket, io, data) => {
        const { groupId } = data || {};
        if (!groupId) return;
        const roomId = String(groupId);
        if (floorControl.releaseFloor(roomId, socket.userId)) {
            clearHoldTimer(roomId);
            logger.info(`Floor liberado en la sala ${roomId} por ${socket.userId}`);
            io.to(roomId).emit('floorIdle', { groupId });
        }
    },

    // Al desconectar, libera los floors que posea ESTE socket (por socket.id, no
    // por userId: el disconnect tardío de una conexión vieja no debe quitarle la
    // palabra al mismo usuario si ya re-adquirió el floor desde una conexión nueva).
    handleDisconnect: (socket, io) => {
        const released = floorControl.releaseAllFloorsBySocket(socket.id);
        released.forEach((roomId) => {
            clearHoldTimer(roomId);
            logger.info(`Floor liberado en la sala ${roomId} por desconexión de ${socket.userId}`);
            io.to(roomId).emit('floorIdle', { groupId: roomId });
        });
    }
};
