const Group = require('../models/group');
const User = require('../models/user');
const { getPlan } = require('../config/plans');

// Enforcement de límites por plan (Sprint 2 S8, pre-Stripe). El gate compara el
// USO REAL contado en vivo contra los límites del catálogo `Plan` (ver
// `src/config/plans.js`), no el snapshot `Company.usage` (que puede derivar). El
// snapshot se mantiene aparte con `refreshUsage` para el panel (S10) y las
// métricas de facturación (S9). Todos reciben un documento `Company` ya cargado.
//
// LIMITACIÓN CONOCIDA (DT-25): assertCan* son check-then-act NO atómicos (cuentan y
// luego el llamador crea el recurso). Bajo peticiones concurrentes del mismo tenant
// el tope puede excederse por (concurrencia − 1). Aceptado en esta fase pre-Stripe;
// el fix (reserva atómica vía `$inc` condicional o transacciones) llega cuando la
// contabilidad de asientos sea autoritativa para facturación (S9).

// Estados de facturación que BLOQUEAN la creación de nuevos recursos (-> 402).
// `trial`, `active` y `past_due` (periodo de gracia/dunning) siguen permitidos; el
// corte real de `past_due` lo gestionará Stripe en S9.
const BLOCKING_STATUSES = ['suspended', 'cancelled'];

const billingBlocked = (company) => BLOCKING_STATUSES.includes(company.status);

// ¿Puede la empresa crear una sala más? Cuenta EN VIVO las salas del tenant y las
// compara con `max_rooms` del plan. Devuelve { ok } o { ok:false, error }.
const assertCanCreateRoom = async (company) => {
    if (billingBlocked(company)) {
        return { ok: false, error: 'Suscripción inactiva: reactiva el plan para crear salas' };
    }
    const plan = getPlan(company.plan_code);
    const active_rooms = await Group.countDocuments({ company_id: company._id });
    if (active_rooms >= plan.max_rooms) {
        return { ok: false, error: `Límite de salas del plan ${plan.name} alcanzado (${plan.max_rooms}). Mejora tu plan.` };
    }
    return { ok: true };
};

// ¿Puede la empresa dar de alta un trabajador más? Cuenta EN VIVO los usuarios con
// `company_role: 'worker'` (el dueño/company_admin no cuenta como asiento) y los
// compara con `max_workers` del plan.
const assertCanAddWorker = async (company) => {
    if (billingBlocked(company)) {
        return { ok: false, error: 'Suscripción inactiva: reactiva el plan para añadir trabajadores' };
    }
    const plan = getPlan(company.plan_code);
    const active_workers = await User.countDocuments({ company_id: company._id, company_role: 'worker' });
    if (active_workers >= plan.max_workers) {
        return { ok: false, error: `Límite de trabajadores del plan ${plan.name} alcanzado (${plan.max_workers}). Mejora tu plan.` };
    }
    return { ok: true };
};

// Recalcula el snapshot `Company.usage` (salas y trabajadores activos) desde los
// conteos reales y lo persiste. Se llama tras crear una sala o dar de alta un
// trabajador, para que el snapshot no derive respecto al uso real.
const refreshUsage = async (company) => {
    const [active_rooms, active_workers] = await Promise.all([
        Group.countDocuments({ company_id: company._id }),
        User.countDocuments({ company_id: company._id, company_role: 'worker' })
    ]);
    company.usage = { active_rooms, active_workers };
    await company.save();
    return company;
};

module.exports = { billingBlocked, assertCanCreateRoom, assertCanAddWorker, refreshUsage };
