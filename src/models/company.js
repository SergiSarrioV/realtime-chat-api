const mongoose = require('mongoose');
const { Schema, model } = mongoose;

// Company: raíz del tenant (multi-tenant B2B, ADR-006). Toda entidad de negocio
// se acota por `company_id`, derivado SIEMPRE de req.user en el servidor.
// Los campos de facturación se modelan aquí desde el inicio (billing_unit +
// quantity) para poder migrar de "por sala" a "por asiento" sin tocar el esquema;
// el enforcement de límites (catálogo Plan + gates 402) y Stripe llegan en slices
// posteriores (S8/S9 del Roadmap).
const CompanySchema = Schema({
    name: {
        type: String,
        required: [true, 'Name is required']
    },
    // Dueño de la empresa (quien la crea queda como company_admin).
    owner_id: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    // Estado de facturación (transiciones manuales hasta integrar Stripe).
    status: {
        type: String,
        enum: ['trial', 'active', 'past_due', 'suspended', 'cancelled'],
        default: 'trial'
    },
    // Plan contratado (código del catálogo `Plan`, aún no creado -> nullable).
    plan_code: {
        type: String,
        default: null
    },
    // Unidad de cobro: por sala al inicio, migrable a asiento (por trabajador).
    billing_unit: {
        type: String,
        enum: ['room', 'seat'],
        default: 'room'
    },
    // Cantidad contratada de la unidad de cobro (nº de salas o de asientos).
    quantity: {
        type: Number,
        default: 0
    },
    // Uso actual (para comparar contra los límites del plan).
    usage: {
        active_rooms: { type: Number, default: 0 },
        active_workers: { type: Number, default: 0 }
    },
    // Datos del proveedor de pago (se rellenan al integrar Stripe, S9).
    billing: {
        provider: { type: String, default: null },
        customer_id: { type: String, default: null },
        subscription_id: { type: String, default: null }
    }
}, { timestamps: true });

module.exports = model('Company', CompanySchema);
