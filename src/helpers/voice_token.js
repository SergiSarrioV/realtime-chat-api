const { AccessToken } = require('livekit-server-sdk');

// Token de acceso al canal de voz (spike PTT, ADR-008). La media viaja por el SFU
// (LiveKit), NUNCA por Node: aquí solo se firma un JWT con los grants de la sala.
// Las credenciales se leen en cada llamada (no al cargar el módulo) para que la
// app arranque sin ellas y los tests puedan fijarlas por entorno.

// Vida del token de voz (formato de jsonwebtoken/LiveKit: '15m', '1h'...). Corto:
// el cliente pide uno nuevo por sesión de voz vía POST /api/rooms/:roomId/voice-token.
const voiceTokenTTL = () => process.env.LIVEKIT_TOKEN_TTL || '15m';

// ¿Está configurado el servicio de voz? Sin las 3 variables el endpoint responde 503.
const voiceConfigured = () => Boolean(
    process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET
);

// Firma el token de voz para que `userId` entre en la sala LiveKit `roomId`.
// El nombre de la sala LiveKit es el _id de la sala (Group) en Mongo: único global,
// así el aislamiento de tenant ya viene dado por la autorización previa
// (requireRoomMembership + canAccessRoom) — nadie obtiene token de una sala ajena.
// canPublish va en true: quién habla DE VERDAD lo decide el floor control (v0
// coopera el cliente; el mute autoritativo server-side llega post-spike).
const generateVoiceToken = async ({ userId, roomId }) => {
    const at = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
        identity: String(userId),
        ttl: voiceTokenTTL()
    });
    at.addGrant({
        roomJoin: true,
        room: String(roomId),
        canPublish: true,
        canSubscribe: true
    });
    return at.toJwt();
};

module.exports = { voiceConfigured, generateVoiceToken };
