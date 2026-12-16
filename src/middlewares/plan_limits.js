const { response } = require('express');
const Company = require('../models/company');
const { assertCanCreateRoom } = require('../helpers/plan');

// Gate de cuota de SALAS (Sprint 2 S8). Se monta tras `requireCompany`, así que
// `req.user.company_id` ya existe. Carga la `Company` (derivada de req.user, nunca
// del cliente), aplica el límite del plan y responde 402 si se supera o si la
// facturación está inactiva. Inyecta la Company en `req.company` para que el
// controlador reutilice el documento (evita una segunda lectura).
//
// La cuota de TRABAJADORES no vive aquí: se comprueba dentro de los controladores
// de invitación (emisión y canje), porque el canje `POST /invitations/accept` es
// público y deriva la empresa de la invitación, no de `req.user`.
const requireRoomQuota = async (req, res = response, next) => {
    try {
        const company = await Company.findById(req.user.company_id);
        if (!company) {
            return res.status(403).json({ error: 'Debes pertenecer a una empresa' });
        }
        const check = await assertCanCreateRoom(company);
        if (!check.ok) {
            return res.status(402).json({ error: check.error });
        }
        req.company = company;
        next();
    } catch (error) {
        next(error);
    }
};

module.exports = { requireRoomQuota };
