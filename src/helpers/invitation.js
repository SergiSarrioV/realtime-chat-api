const crypto = require('crypto');
const Invitation = require('../models/invitation');

// Días de vida de una invitación (configurable; por defecto 7).
const INVITATION_TTL_DAYS = Number(process.env.INVITATION_TTL_DAYS) || 7;

// Hash SHA-256 del token opaco. En BD solo se guarda el hash, nunca el token en claro.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Emite una invitación: genera un token opaco aleatorio, guarda su hash con
// caducidad y devuelve { token (en claro, para compartir UNA vez), invitation }.
const issueInvitation = async ({ company_id, room_id = null, role = 'member', created_by }) => {
    const token = crypto.randomBytes(48).toString('hex');
    const expires_at = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
    const invitation = await Invitation.create({
        company_id,
        room_id,
        role,
        created_by,
        token_hash: hashToken(token),
        expires_at
    });
    return { token, invitation };
};

// Devuelve la invitación si el token es válido, sin usar y no caducado; si no, null
// (y limpia el documento caducado). Solo lectura (no consume).
const findValidInvitation = async (token) => {
    if (!token) return null;
    const doc = await Invitation.findOne({ token_hash: hashToken(token) });
    if (!doc) return null;
    if (doc.used_at) return null;
    if (doc.expires_at.getTime() < Date.now()) {
        await Invitation.deleteOne({ _id: doc._id });
        return null;
    }
    return doc;
};

// Consumo atómico de un solo uso: marca used_at SOLO si aún no estaba usada ni
// caducada. Devuelve la invitación consumida o null si ya no era válida (evita el
// doble canje bajo concurrencia). Se usará en el canje del enlace (S5).
const consumeInvitation = async (token) => {
    if (!token) return null;
    return Invitation.findOneAndUpdate(
        { token_hash: hashToken(token), used_at: null, expires_at: { $gt: new Date() } },
        { used_at: new Date() },
        { new: true }
    );
};

// Revoca (borra) una invitación por su id, acotada a una empresa. Idempotente.
const revokeInvitation = async (invitationId, company_id) => {
    await Invitation.deleteOne({ _id: invitationId, company_id });
};

module.exports = {
    issueInvitation,
    findValidInvitation,
    consumeInvitation,
    revokeInvitation
};
