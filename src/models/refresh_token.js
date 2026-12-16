const mongoose = require('mongoose');

const RefreshTokenSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Solo se guarda el HASH SHA-256 del refresh token opaco, nunca el valor en claro.
    token_hash: { type: String, required: true, unique: true },
    expires_at: { type: Date, required: true }
}, { timestamps: true });

// Índice TTL: MongoDB elimina el documento automáticamente cuando expires_at vence.
RefreshTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('RefreshToken', RefreshTokenSchema);
