const { response } = require('express');
const bcryptjs = require('bcryptjs');
const Invitation = require('../models/invitation');
const Group = require('../models/group');
const User = require('../models/user');
const Company = require('../models/company');
const { issueInvitation, findValidInvitation, consumeInvitation, revokeInvitation } = require('../helpers/invitation');
const { assertCanAddWorker, refreshUsage } = require('../helpers/plan');
const { jwtGenerate } = require('../helpers/jwt_generate');
const { issueRefreshToken } = require('../helpers/refresh_token');

// Emite una invitación para la empresa del admin autenticado. Si se indica room_id,
// debe ser una sala de la MISMA empresa. Devuelve el token en claro (solo se muestra
// AQUÍ, una vez) + los metadatos de la invitación.
const createInvitation = async (req, res = response, next) => {
    try {
        const { room_id = null, role = 'member' } = req.body;

        // Si se invita a una sala concreta, debe pertenecer a la empresa del admin.
        if (room_id) {
            const room = await Group.findById(room_id);
            if (!room || !room.company_id.equals(req.user.company_id)) {
                return res.status(404).json({ error: 'Sala no encontrada' });
            }
        }

        // Gate de asientos (fail-fast): no emitir invitaciones si la empresa ya
        // está en su límite de trabajadores o su facturación está inactiva (402).
        // El control AUTORITATIVO se repite en el canje (acceptInvitation).
        const company = await Company.findById(req.user.company_id);
        if (!company) {
            return res.status(403).json({ error: 'Debes pertenecer a una empresa' });
        }
        const seatCheck = await assertCanAddWorker(company);
        if (!seatCheck.ok) {
            return res.status(402).json({ error: seatCheck.error });
        }

        const { token, invitation } = await issueInvitation({
            company_id: req.user.company_id,
            room_id,
            role,
            created_by: req.user._id
        });

        res.status(201).json({ token, invitation });
    } catch (error) {
        next(error);
    }
};

// Lista las invitaciones de la empresa del admin (metadatos, sin el token_hash).
const getInvitations = async (req, res = response, next) => {
    try {
        const invitations = await Invitation.find({ company_id: req.user.company_id })
            .select('-token_hash');
        res.json({ invitations });
    } catch (error) {
        next(error);
    }
};

// Revoca una invitación de la empresa del admin (idempotente; acotada al tenant).
const deleteInvitation = async (req, res = response, next) => {
    try {
        await revokeInvitation(req.params.id, req.user.company_id);
        res.json({ msg: 'Invitación revocada' });
    } catch (error) {
        next(error);
    }
};

// Canje PÚBLICO del enlace de invitación (money path): da de alta al trabajador
// vinculado a la empresa de la invitación, lo une a la sala si la había, y lo deja
// logueado (par de tokens). Un solo uso garantizado por consumeInvitation (atómico).
const acceptInvitation = async (req, res = response, next) => {
    try {
        const { token, name, email, phone, password } = req.body;

        // 1) Validar la invitación ANTES de consumirla (no quemarla por un duplicado).
        const invitation = await findValidInvitation(token);
        if (!invitation) {
            return res.status(400).json({ error: 'Invitación inválida, caducada o ya usada' });
        }

        // 2) Empresa de la invitación (para el gate de asientos y el snapshot de uso).
        const company = await Company.findById(invitation.company_id);
        if (!company) {
            return res.status(400).json({ error: 'Invitación inválida, caducada o ya usada' });
        }

        // 3) El email/phone es único POR EMPRESA: no puede existir ya en esta empresa.
        const exists = await User.findOne({
            company_id: invitation.company_id,
            $or: [{ email }, { phone }]
        });
        if (exists) {
            return res.status(400).json({ error: 'Ya existe un usuario con ese email o teléfono en la empresa' });
        }

        // 4) Gate de asientos (última línea de defensa, ANTES de consumir): si la
        // empresa ya está en su límite de trabajadores o su facturación está
        // inactiva -> 402, sin quemar el enlace (el admin mejora el plan y reintenta).
        // OJO: es un check-then-act NO atómico (cuenta en vivo y luego crea); bajo
        // canjes concurrentes de invitaciones distintas puede excederse el tope por
        // 1-2 asientos. Aceptado pre-Stripe; reserva atómica pendiente (DT-25).
        const seatCheck = await assertCanAddWorker(company);
        if (!seatCheck.ok) {
            return res.status(402).json({ error: seatCheck.error });
        }

        // 5) Consumo atómico de un solo uso (cierra la carrera de doble canje).
        const consumed = await consumeInvitation(token);
        if (!consumed) {
            return res.status(400).json({ error: 'Invitación inválida, caducada o ya usada' });
        }

        // 6) Alta del trabajador vinculado a la empresa de la invitación.
        const salt = bcryptjs.genSaltSync();
        const user = new User({
            name,
            email,
            phone,
            password: bcryptjs.hashSync(password, salt),
            company_id: invitation.company_id,
            company_role: 'worker'
        });
        await user.save();

        // 7) Si la invitación traía sala (de la misma empresa), lo une con su rol.
        if (invitation.room_id) {
            await Group.updateOne(
                { _id: invitation.room_id, company_id: invitation.company_id },
                { $push: { members: { user_id: user._id, role: invitation.role } } }
            );
        }

        // 8) Actualiza el snapshot de uso de la empresa (nuevo trabajador activo).
        await refreshUsage(company);

        // 9) Deja al trabajador logueado.
        const accessToken = await jwtGenerate(user._id);
        const refreshToken = await issueRefreshToken(user._id);

        res.status(201).json({ user, accessToken, refreshToken });
    } catch (error) {
        next(error);
    }
};

module.exports = { createInvitation, getInvitations, deleteInvitation, acceptInvitation };
