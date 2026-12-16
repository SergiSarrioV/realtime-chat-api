const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { createCompany, getMyCompany } = require('../controllers/company_controller');

const router = Router();

// Crear empresa (el creador queda como company_admin de la nueva empresa).
router.post('/', [
    validate_jwt,
    check('name', 'Name is required').not().isEmpty(),
    field_validator
], createCompany);

// Empresa del usuario autenticado.
router.get('/me', validate_jwt, getMyCompany);

module.exports = router;
