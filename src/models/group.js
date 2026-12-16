const mongoose = require("mongoose");

const GroupSchema = new mongoose.Schema({
    name: { type: String, required: true },
    // Multi-tenant (ADR-006): toda sala pertenece a una empresa. Required: no se
    // crean salas sin tenant. El modelo sigue llamándose Group (rename a Room
    // diferido); "Sala/Room" es el alias de producto.
    company_id: { type: mongoose.Schema.Types.ObjectId, ref: "Company", required: true, index: true },
    admin_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    members: [
        {
            user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            role: { type: String, enum: ["admin", "member"], default: "member" },
            muted: { type: Boolean, default: false },
            // Miembro bloqueado en la sala (gestión de miembros, Sprint 2 S6).
            blocked: { type: Boolean, default: false }
        }
    ]
}, { timestamps: true });

module.exports = mongoose.model("Group", GroupSchema);

