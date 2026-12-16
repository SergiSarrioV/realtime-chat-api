const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { getSettings, updateSettings } = require('../controllers/settings_controller');

const router = Router();

// Obtener ajustes de un usuario
router.get('/user/:user_id', [
    validate_jwt,
    check('user_id', 'User ID is required').not().isEmpty(),
    field_validator
], getSettings);

// Actualizar ajustes de un usuario
router.put('/user/:user_id', [
    validate_jwt,
    check('user_id', 'User ID is required').not().isEmpty(),
    field_validator
], updateSettings);

module.exports = router;