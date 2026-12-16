const { canAccessRoom } = require('../sockets/socketAuth');
const { voiceConfigured, generateVoiceToken } = require('../helpers/voice_token');

// Emite el token de voz de la sala (spike PTT, ADR-008). `requireRoomMembership()`
// (middleware) ya validó sala + tenant + membresía e inyectó req.room.
const voiceTokenPost = async (req, res, next) => {
    try {
        if (!voiceConfigured()) {
            return res.status(503).json({ error: 'Servicio de voz no configurado' });
        }

        // La llamada a canAccessRoom NO es redundante con el middleware:
        // requireRoomMembership no comprueba `blocked` (y acepta al admin_id aunque
        // no figure en members); esta función pura aplica la MISMA regla que la capa
        // de sockets (S7): sala del tenant + miembro + NO bloqueado.
        if (!canAccessRoom(req.room, req.user.id, req.user.company_id)) {
            return res.status(403).json({ error: 'No autorizado en esta sala' });
        }

        const token = await generateVoiceToken({ userId: req.user.id, roomId: req.room._id });
        res.json({ token, url: process.env.LIVEKIT_URL, room: String(req.room._id) });
    } catch (error) {
        next(error);
    }
};

module.exports = { voiceTokenPost };
