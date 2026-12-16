const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { sendMessage, getMessages } = require('../controllers/messages_controller');

const router = Router();

// Enviar mensaje
router.post('/send', [
    validate_jwt,
    check('receiver_id', 'Receiver ID is required').not().isEmpty(),
    check('message_type', 'Message type is required').not().isEmpty(),
    field_validator
], sendMessage);

// Obtener mensajes entre dos usuarios
router.get('/between/:user1_id/:user2_id', [
    validate_jwt,
    check('user1_id', 'User1 ID is required').not().isEmpty(),
    check('user2_id', 'User2 ID is required').not().isEmpty(),
    field_validator
], getMessages);

module.exports = router;