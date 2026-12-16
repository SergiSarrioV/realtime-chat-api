const { Router } = require('express');
const { check } = require('express-validator');

// TODO: Middlewares - Validar campos
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');
const { authLimiter } = require('../middlewares/rate_limit');

// TODO: Helpers - Validar email, usuario, etc

// Controllers
const { usersPost, usersGetContacts, usersUpdate, deleteContact, deleteUser } = require('../controllers/users_controller');

const router = Router();

// Post users
router.post('/register', [
    authLimiter,
    check('name', 'Name is required').not().isEmpty(),
    check('email', 'Mail is required').isEmail(),
    check('phone', 'Telephone is required').not().isEmpty(),
    check('password', 'Password is required. Minimum 6 caracters').isLength({ min: 6 }),
    field_validator
], usersPost);

// Obtener contactos
router.get('/get_contacts', validate_jwt, usersGetContacts);

// Actualizar usuario
router.put('/update/:id', [
    validate_jwt,
    check('id', 'User ID is required').not().isEmpty(),
    field_validator
], usersUpdate);

// Eliminar contacto
router.delete('/delete_contact/:user_id/:contact_id', [
    validate_jwt,
    check('user_id', 'User ID is required').not().isEmpty(),
    check('contact_id', 'Contact ID is required').not().isEmpty(),
    field_validator
], deleteContact);

// Eliminar usuario
router.delete('/delete/:id', [
    validate_jwt,
    check('id', 'User ID is required').not().isEmpty(),
    field_validator
], deleteUser);

module.exports = router;