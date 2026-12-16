const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');
const { requireCompanyRole } = require('../middlewares/authz');

// Controllers
const { createInvitation, getInvitations, deleteInvitation, acceptInvitation } = require('../controllers/invitations_controller');

const router = Router();

// Canje PÚBLICO del enlace: alta del trabajador (no requiere JWT; se autentica con
// el token opaco de la invitación). Debe ir antes de las rutas de admin.
router.post('/accept', [
    check('token', 'Token de invitación requerido').not().isEmpty(),
    check('name', 'Name is required').not().isEmpty(),
    check('email', 'Email inválido').isEmail(),
    check('phone', 'Phone is required').not().isEmpty(),
    check('password', 'La contraseña debe tener al menos 6 caracteres').isLength({ min: 6 }),
    field_validator
], acceptInvitation);

// Emitir invitación (solo admin de empresa).
router.post('/', [
    validate_jwt,
    requireCompanyRole('company_admin'),
    check('role', 'Role inválido').optional().isIn(['admin', 'member']),
    field_validator
], createInvitation);

// Listar invitaciones de la empresa.
router.get('/', [validate_jwt, requireCompanyRole('company_admin')], getInvitations);

// Revocar una invitación.
router.delete('/:id', [validate_jwt, requireCompanyRole('company_admin')], deleteInvitation);

module.exports = router;
