const mongoose = require('mongoose');
const { Schema, model } = mongoose;

const UserSchema = Schema({
    name: { 
        type: String, 
        required: [true, "Fild required." ]
    },
    email: {
        type: String,
        required: true
    },
    phone: {
        type: String,
        required: true
    },
    profile_picture: { type: String },
    status: { type: String, default: 'offline' },
    // Tenencia multi-tenant (ADR-006): empresa a la que pertenece el usuario y su
    // rol dentro de ella. Nullable para no romper usuarios legacy sin empresa.
    // `company_id` es la fuente de verdad del tenant (se deriva de req.user, nunca
    // del cliente).
    company_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        default: null,
        index: true
    },
    company_role: {
        type: String,
        enum: ['company_admin', 'worker'],
        default: null
    },
    password: { 
        type: String, 
        required: true 
    },
    contacts: [
        {
            contact_id: {
                type:
                    mongoose.Schema.Types.ObjectId, ref: 'User'
            },
            muted: { type: Boolean, default: false },
            blocked: {
                type: Boolean, default: false
            },
            favorite: {
                type: Boolean, default: false
            }
        }
    ],
    created_at: { type: Date, default: Date.now }
});


// Unicidad de email/phone POR EMPRESA (multi-tenant, Sprint 2 S4): dos empresas
// pueden dar de alta el mismo email/phone de forma independiente. Sustituye al
// `unique` global anterior. NOTA de migración: en BDs existentes hay que dropear
// los índices antiguos `email_1`/`phone_1` para que deje de aplicarse la unicidad
// global (Mongoose no los elimina solo).
UserSchema.index({ company_id: 1, email: 1 }, { unique: true });
UserSchema.index({ company_id: 1, phone: 1 }, { unique: true });

UserSchema.methods.toJSON = function() {
    const { __v, password, _id, ...usuario  } = this.toObject();
    usuario.uid = _id;
    return usuario;
}

module.exports = model('User', UserSchema);

