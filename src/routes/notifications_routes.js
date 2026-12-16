const { Router } = require('express');
const { check } = require('express-validator');

// Middlewares
const { field_validator } = require('../middlewares/field_validator');
const { validate_jwt } = require('../middlewares/jwt_validator');

// Controllers
const { createNotification, getNotifications, markAsRead } = require('../controllers/notifications_controller');

const router = Router();

// Crear notificación
router.post('/create', [
    validate_jwt,
    check('type', 'Type is required').not().isEmpty(),
    field_validator
], createNotification);

// Obtener notificaciones de un usuario
router.get('/user/:user_id', [
    validate_jwt,
    check('user_id', 'User ID is required').not().isEmpty(),
    field_validator
], getNotifications);

// Marcar notificación como leída
router.put('/read/:notification_id', [
    validate_jwt,
    check('notification_id', 'Notification ID is required').not().isEmpty(),
    field_validator
], markAsRead);

module.exports = router;