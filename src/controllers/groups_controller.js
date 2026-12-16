const Group = require('../models/group');
const User = require('../models/user');
const { refreshUsage } = require('../helpers/plan');

// Get groups (salas)
const groupsGet = async (req, res, next) => {
    try {
        // Solo las salas de la empresa del usuario donde además es miembro.
        // El filtro por company_id es aislamiento de tenant defensivo (ADR-006);
        // la pertenencia ya acota a las salas propias del usuario.
        const groups = await Group.find({
            company_id: req.user.company_id,
            'members.user_id': req.user._id
        }).populate('admin_id').populate('members.user_id');
        res.json({ groups });
    } catch (error) {
        next(error);
    }
};


// Create group (sala). `requireCompany` (middleware) garantiza que el usuario
// pertenece a una empresa; la sala hereda ese company_id (derivado de req.user).
const groupsPost = async (req, res, next) => {
    const { name } = req.body;
    // El admin de la sala es el usuario autenticado, no un id del body.
    const admin_id = req.user._id;
    try {
        const group = new Group({
            name,
            company_id: req.user.company_id,
            admin_id,
            members: [{ user_id: admin_id, role: 'admin' }]
        });
        await group.save();
        // Actualiza el snapshot de uso de la empresa (req.company lo cargó
        // requireRoomQuota; el gate ya validó que hay cuota para esta sala).
        if (req.company) {
            await refreshUsage(req.company);
        }
        res.json({ group });
    } catch (error) {
        next(error);
    }
};


// Add user to group (sala). `requireRoomMembership('admin')` (middleware) ya validó
// sala + tenant + que el solicitante es admin, e inyectó req.room. Aquí solo se
// comprueba que el trabajador objetivo sea de la MISMA empresa (cierra la fuga
// cross-tenant) y se añade a la sala.
const groupAddUser = async (req, res, next) => {
    const { userId } = req.body;
    try {
        const group = req.room;

        const user = await User.findById(userId);
        if (!user || !user.company_id || !user.company_id.equals(req.user.company_id)) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        if (!group.members.some(member => member.user_id.equals(userId))) {
            group.members.push({ user_id: userId });
            await group.save();
        }

        res.json({ msg: 'Usuario agregado a la sala' });
    } catch (error) {
        next(error);
    }
};


// Lista los miembros de la sala. `requireRoomMembership()` (middleware) validó
// sala + tenant + membresía e inyectó req.room.
const roomMembers = async (req, res, next) => {
    try {
        const group = req.room;
        await group.populate('members.user_id', 'name phone status company_role');
        res.json({ members: group.members });
    } catch (error) {
        next(error);
    }
};


// Expulsa a un miembro de la sala (solo admin de la sala; req.room de
// requireRoomMembership('admin')). No se puede expulsar al admin/dueño.
const roomRemoveMember = async (req, res, next) => {
    try {
        const { userId } = req.params;
        const group = req.room;

        if (group.admin_id.equals(userId)) {
            return res.status(400).json({ error: 'No puedes expulsar al administrador de la sala' });
        }

        const before = group.members.length;
        group.members = group.members.filter(m => !m.user_id.equals(userId));
        if (group.members.length === before) {
            return res.status(404).json({ error: 'Miembro no encontrado' });
        }

        await group.save();
        res.json({ msg: 'Miembro expulsado de la sala' });
    } catch (error) {
        next(error);
    }
};


// Bloquea/desbloquea a un miembro de la sala (solo admin). El admin/dueño no se
// puede bloquear. El efecto en tiempo real (impedir emitir) llega con S7.
const roomBlockMember = async (req, res, next) => {
    try {
        const { userId } = req.params;
        const { blocked = true } = req.body;
        const group = req.room;

        if (group.admin_id.equals(userId)) {
            return res.status(400).json({ error: 'No puedes bloquear al administrador de la sala' });
        }

        const member = group.members.find(m => m.user_id.equals(userId));
        if (!member) {
            return res.status(404).json({ error: 'Miembro no encontrado' });
        }

        member.blocked = blocked;
        await group.save();
        res.json({ msg: blocked ? 'Miembro bloqueado' : 'Miembro desbloqueado' });
    } catch (error) {
        next(error);
    }
};


module.exports = { groupsGet, groupsPost, groupAddUser, roomMembers, roomRemoveMember, roomBlockMember };