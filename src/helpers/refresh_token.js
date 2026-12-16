const crypto = require('crypto');
const RefreshToken = require('../models/refresh_token');

// Días de vida del refresh token (configurable; por defecto 30).
const REFRESH_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS) || 30;

// Hash SHA-256 del token opaco. En BD solo se guarda el hash, nunca el token en claro.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Emite un refresh token nuevo para un usuario: genera un valor opaco aleatorio,
// guarda su hash en BD con caducidad y devuelve el token en claro (para el cliente).
const issueRefreshToken = async (userId) => {
    const token = crypto.randomBytes(48).toString('hex');
    const expires_at = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
    await RefreshToken.create({ user_id: userId, token_hash: hashToken(token), expires_at });
    return token;
};

// Devuelve el documento si el refresh token es válido y no ha caducado; si no, null
// (y limpia el documento caducado).
const findValidRefreshToken = async (token) => {
    if (!token) return null;
    const doc = await RefreshToken.findOne({ token_hash: hashToken(token) });
    if (!doc) return null;
    if (doc.expires_at.getTime() < Date.now()) {
        await RefreshToken.deleteOne({ _id: doc._id });
        return null;
    }
    return doc;
};

// Revoca (borra) un refresh token concreto. Idempotente.
const revokeRefreshToken = async (token) => {
    if (!token) return;
    await RefreshToken.deleteOne({ token_hash: hashToken(token) });
};

module.exports = {
    issueRefreshToken,
    findValidRefreshToken,
    revokeRefreshToken
};
