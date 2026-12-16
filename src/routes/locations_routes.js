const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { sendLocation, getLocations, sendLocationGroup, getLocationsFromGroup } = require('../controllers/locations_controller');

const router = Router();

// Enviar ubicación
router.post('/send', [
    check('sender_id', 'Sender ID is required').not().isEmpty(),
    check('receiver_id', 'Receiver ID is required').not().isEmpty(),
    check('latitude', 'Latitude is required').not().isEmpty(),
    check('longitude', 'Longitude is required').not().isEmpty(),
    field_validator
], sendLocation);

// Obtener ubicaciones entre dos usuarios
router.get('/between/:user1_id/:user2_id', [
    check('user1_id', 'User1 ID is required').not().isEmpty(),
    check('user2_id', 'User2 ID is required').not().isEmpty(),
    field_validator
], getLocations);

// Enviar ubicación a un grupo
router.post('/send/group', [
    check('sender_id', 'Sender ID is required').not().isEmpty(),
    check('group_id', 'Group ID is required').not().isEmpty(),
    check('latitude', 'Latitude is required').not().isEmpty(),
    check('longitude', 'Longitude is required').not().isEmpty(),
    field_validator
], sendLocationGroup);

// Obtener ubicaciones de un usuario en un grupo
router.get('/group/:group_id/:user_id', [
    check('group_id', 'Group ID is required').not().isEmpty(),
    check('user_id', 'User ID is required').not().isEmpty(),
    field_validator
], getLocationsFromGroup);

module.exports = router;