const mongoose = require('mongoose');

// Invitación de alta de un trabajador a una empresa (y opcionalmente a una sala).
// Calca el patrón de `RefreshToken`: token opaco cuyo HASH SHA-256 es lo único que
// se guarda, con caducidad (índice TTL) y marca de un solo uso. El canje (alta del
// trabajador) es el Slice 5. Multi-tenant: toda invitación pertenece a una empresa.
const InvitationSchema = new mongoose.Schema({
    company_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    // Sala a la que se une el trabajador al aceptar (opcional: invitación solo a la empresa).
    room_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
    // Rol en la sala al aceptar (si hay room_id).
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    // Solo se guarda el HASH SHA-256 del token opaco, nunca el valor en claro.
    token_hash: { type: String, required: true, unique: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Marca de un solo uso: se rellena al canjear la invitación (S5).
    used_at: { type: Date, default: null },
    expires_at: { type: Date, required: true }
}, { timestamps: true });

// Índice TTL: MongoDB elimina la invitación automáticamente cuando expires_at vence.
InvitationSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Invitation', InvitationSchema);
