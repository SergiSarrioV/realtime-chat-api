// Catálogo de planes (pre-Stripe). Estático en código a propósito: los planes son
// pocos y cambian rara vez, así que mantenerlos aquí los hace deterministas y
// triviales de testear sin BD ni seed (mismo criterio que la función pura
// `canAccessRoom` de sockets). El campo `plan_code` de `Company` mapea a una de
// estas claves; `null` o un código desconocido -> plan 'free'. Cuando entre Stripe
// (S9), cada Price de Stripe se mapeará a uno de estos `code`.
//
// Límites ilustrativos (nº de salas y de trabajadores por empresa). El dueño
// (company_admin) NO ocupa asiento de trabajador: `max_workers` acota solo a los
// usuarios con `company_role: 'worker'`.
const PLANS = {
    free:     { code: 'free',     name: 'Free',     max_rooms: 1,  max_workers: 3   },
    team:     { code: 'team',     name: 'Team',     max_rooms: 10, max_workers: 25  },
    business: { code: 'business', name: 'Business', max_rooms: 50, max_workers: 200 }
};

// Devuelve el plan del código dado; cae a 'free' si el código es null o desconocido.
const getPlan = (code) => PLANS[code] || PLANS.free;

module.exports = { PLANS, getPlan };
