const Notification = require('../models/notification');
const User = require('../models/user');
const Message = require('../models/message');

// Crear notificación
const createNotification = async (req, res, next) => {
    // La notificación se crea para el usuario autenticado (no se acepta user_id del body).
    const user_id = req.user._id;
    const { message_id, type } = req.body;
    try {
        const notification = new Notification({ user_id, message_id, type });
        await notification.save();

        res.json({ notification });
    } catch (error) {
        next(error);
    }
};

// Obtener notificaciones de un usuario
const getNotifications = async (req, res, next) => {
    const { user_id } = req.params;

    // Solo puedes ver tus propias notificaciones.
    if (req.user.id !== user_id) {
        return res.status(403).json({ error: 'No autorizado' });
    }

    try {
        const notifications = await Notification.find({ user_id }).populate('message_id').sort({ createdAt: -1 });

        res.json({ notifications });
    } catch (error) {
        next(error);
    }
};

// Marcar notificación como leída
const markAsRead = async (req, res, next) => {
    const { notification_id } = req.params;
    try {
        const notification = await Notification.findById(notification_id);

        if (!notification) {
            return res.status(404).json({ error: 'Notificación no encontrada' });
        }

        // Solo puedes marcar tus propias notificaciones.
        if (!notification.user_id.equals(req.user._id)) {
            return res.status(403).json({ error: 'No autorizado' });
        }

        notification.read = true;
        await notification.save();

        res.json({ notification });
    } catch (error) {
        next(error);
    }
};

module.exports = { createNotification, getNotifications, markAsRead };