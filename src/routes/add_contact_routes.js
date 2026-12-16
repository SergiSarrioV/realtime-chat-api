const { Router } = require('express');
const { check } = require('express-validator');

// TODO: Middlewares - Validar campos
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { addContactPost, getUserContacts } = require('../controllers/add_contact_controller');


// TODO: Helpers - Validar email, usuario, etc
// TODO: Controllers

const router = Router();

// Post new contact
router.post('/', [
    validate_jwt,
    check('phone', 'Agregar un numero de teléfono').not().isEmpty(),
    field_validator
], addContactPost);

// Get contacts from user
router.get('/:id', validate_jwt, getUserContacts);


module.exports = router;

