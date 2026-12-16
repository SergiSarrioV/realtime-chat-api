// Autorización de acceso a una sala desde la capa de sockets (Sprint 2 S7).
// Función PURA y testeable: dado el documento de la sala (Group), el userId y el
// companyId resueltos del token en el handshake, decide si el usuario puede
// unirse o emitir en esa sala. Aplica el aislamiento multi-tenant de ADR-006
// (la sala debe ser de su empresa), la membresía y el bloqueo del miembro (S6).
const canAccessRoom = (group, userId, companyId) => {
    if (!group || !companyId) return false;

    // Tenant: la sala debe pertenecer a la empresa del socket.
    if (String(group.company_id) !== String(companyId)) return false;

    // Membresía: el usuario debe ser miembro de la sala y no estar bloqueado.
    const member = (group.members || []).find(
        (m) => m.user_id && String(m.user_id) === String(userId)
    );
    if (!member || member.blocked) return false;

    return true;
};

module.exports = { canAccessRoom };
