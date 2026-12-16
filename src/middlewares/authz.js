const { response } = require('express');
const Group = require('../models/group');

// Middlewares de autorización multi-tenant reutilizables (Sprint 2 S3, ADR-006).
// Todos asumen que `validate_jwt` ya cargó el documento del usuario en req.user.
// La identidad del tenant (company_id) se deriva SIEMPRE de req.user, nunca del
// cliente.

// Exige que el usuario autenticado pertenezca a una empresa.
const requireCompany = (req, res = response, next) => {
    if (!req.user.company_id) {
        return res.status(403).json({ error: 'Debes pertenecer a una empresa' });
    }
    next();
};

// Exige que el usuario tenga uno de los roles de empresa indicados
// (p.ej. 'company_admin'). Implica requireCompany. Se usará en los slices de
// invitación y facturación (S4/S6/S8).
const requireCompanyRole = (...roles) => (req, res = response, next) => {
    if (!req.user.company_id) {
        return res.status(403).json({ error: 'Debes pertenecer a una empresa' });
    }
    if (!roles.includes(req.user.company_role)) {
        return res.status(403).json({ error: 'No autorizado: rol de empresa insuficiente' });
    }
    next();
};

// Exige que el usuario sea miembro de la sala referenciada
// (`req.params.roomId` o `req.body.groupId`), acotada a SU empresa. Con
// role='admin' exige además ser admin de la sala. Inyecta la sala en `req.room`
// para que el controlador no vuelva a cargarla.
const requireRoomMembership = (role) => async (req, res = response, next) => {
    try {
        const roomId = req.params.roomId || req.body.groupId;
        const group = await Group.findById(roomId);

        // Tenant-check: una sala de otra empresa "no existe" (404, ADR-006: no se
        // revela la existencia de recursos de otro tenant).
        if (!group || !group.company_id.equals(req.user.company_id)) {
            return res.status(404).json({ error: 'Sala no encontrada' });
        }

        const isAdmin = group.admin_id.equals(req.user._id) ||
            group.members.some(m => m.user_id && m.user_id.equals(req.user._id) && m.role === 'admin');
        const isMember = isAdmin ||
            group.members.some(m => m.user_id && m.user_id.equals(req.user._id));

        if (role === 'admin' ? !isAdmin : !isMember) {
            return res.status(403).json({ error: 'No autorizado en esta sala' });
        }

        req.room = group;
        next();
    } catch (error) {
        next(error);
    }
};

module.exports = { requireCompany, requireCompanyRole, requireRoomMembership };
