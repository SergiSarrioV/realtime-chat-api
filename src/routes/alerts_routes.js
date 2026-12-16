const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { alertsGet, alertsPost, alertsPut, alertsDelete } = require('../controllers/alerts_controller');

const router = Router();

// Get alert por id (solo del propio usuario)
router.get('/get_alert/:id', validate_jwt, alertsGet);

// Create alert (campos alineados con el modelo Alert; user_id se toma del token)
router.post('/create_alert', [
    validate_jwt,
    check('related_id', 'related_id is required').not().isEmpty(),
    check('related_type', 'related_type must be message|location|call|event').isIn(['message', 'location', 'call', 'event']),
    check('alert_type.name', 'alert_type.name must be emergency|warning|info|reminder').isIn(['emergency', 'warning', 'info', 'reminder']),
    check('alert_level', 'alert_level must be red|yellow|blue|violet').isIn(['red', 'yellow', 'blue', 'violet']),
    field_validator
], alertsPost);

// Update alert (parcial; solo del propio usuario)
router.put('/update_alert/:id', validate_jwt, alertsPut);

// Delete alert (solo del propio usuario)
router.delete('/delete_alert/:id', validate_jwt, alertsDelete);

module.exports = router;
