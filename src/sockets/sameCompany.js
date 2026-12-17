const User = require('../models/user');

// ¿Pertenece `targetUserId` a la misma empresa que el socket? Acota al tenant los
// eventos dirigidos a un usuario concreto (alertas y notificaciones). La empresa del
// emisor sale del handshake (socket.companyId), nunca del payload del cliente.
const isSameCompany = async (socket, targetUserId) => {
    // Solo ids en texto: un array u objeto haría que io.to() alcanzara otras rooms.
    if (!socket.companyId || typeof targetUserId !== 'string') return false;

    const target = await User.findById(targetUserId).select('company_id');
    return Boolean(target?.company_id) && String(target.company_id) === String(socket.companyId);
};

module.exports = { isSameCompany };
