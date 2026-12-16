const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');
const { requireCompany, requireRoomMembership } = require('../middlewares/authz');
const { requireRoomQuota } = require('../middlewares/plan_limits');

// Controllers
const {
    groupsGet, groupsPost, groupAddUser,
    roomMembers, roomRemoveMember, roomBlockMember
} = require('../controllers/groups_controller');
const { voiceTokenPost } = require('../controllers/voice_controller');

const router = Router();

// Get groups
router.get('/all_groups', validate_jwt, groupsGet);

// Post groups (crear sala) — requiere pertenecer a una empresa y no superar la
// cuota de salas del plan (requireRoomQuota -> 402 si se excede).
router.post('/create_group', [
    validate_jwt,
    check('name', 'Name is required').not().isEmpty(),
    field_validator
], requireCompany, requireRoomQuota, groupsPost);

// Add user to group (sala) — solo el admin de la sala (mismo tenant).
router.post('/add_user', [
    validate_jwt,
    check('groupId', 'Group ID is required').not().isEmpty(),
    check('userId', 'User ID is required').not().isEmpty(),
    field_validator
], requireRoomMembership('admin'), groupAddUser);

// --- Gestión de miembros de una sala (Sprint 2 S6) ---

// Listar miembros de la sala (cualquier miembro de la sala).
router.get('/:roomId/members', validate_jwt, requireRoomMembership(), roomMembers);

// Expulsar a un miembro (solo admin de la sala).
router.delete('/:roomId/members/:userId', validate_jwt, requireRoomMembership('admin'), roomRemoveMember);

// Bloquear/desbloquear a un miembro (solo admin de la sala).
router.put('/:roomId/members/:userId/block', [
    validate_jwt,
    check('blocked', 'blocked debe ser booleano').optional().isBoolean(),
    field_validator
], requireRoomMembership('admin'), roomBlockMember);

// --- Voz PTT (spike ADR-008) ---

// Token de voz LiveKit de la sala (cualquier miembro NO bloqueado; el controller
// añade canAccessRoom porque requireRoomMembership no comprueba `blocked`).
router.post('/:roomId/voice-token', validate_jwt, requireRoomMembership(), voiceTokenPost);

module.exports = router;