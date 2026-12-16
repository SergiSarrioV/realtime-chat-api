const { response } = require('express');

const Alert = require('../models/alert');

// Get alert por id (solo del propio usuario)
const alertsGet = async (req, res = response, next) => {
    try {
        const { id } = req.params;

        const alert = await Alert.findById(id);
        if (!alert) {
            return res.status(404).json({ error: "Alert not found." });
        }
        if (!alert.user_id.equals(req.user._id)) {
            return res.status(403).json({ error: "No autorizado" });
        }

        res.json({ alert });

    } catch (error) {
        next(error);
    }
};

// Create alert (campos alineados con el modelo Alert; user_id se toma del token)
const alertsPost = async (req, res = response, next) => {
    try {
        const { related_id, related_type, alert_type, alert_action, alert_level } = req.body;

        const alert = new Alert({
            user_id: req.user.id, // el dueño de la alerta es el usuario autenticado
            related_id,
            related_type,
            alert_type,           // { name, description }
            alert_action,         // { vibration, sound, popup }
            alert_level
        });

        await alert.save();

        res.status(201).json({ alert });

    } catch (error) {
        next(error);
    }
};

// Update alert (parcial; solo del propio usuario; no permite reasignar user_id)
const alertsPut = async (req, res = response, next) => {
    try {
        const { id } = req.params;
        const { _id, __v, user_id, ...data } = req.body;

        const alert = await Alert.findById(id);
        if (!alert) {
            return res.status(404).json({ error: "Alert not found." });
        }
        if (!alert.user_id.equals(req.user._id)) {
            return res.status(403).json({ error: "No autorizado" });
        }

        const updated = await Alert.findByIdAndUpdate(id, data, { new: true, runValidators: true });

        res.json({ alert: updated });

    } catch (error) {
        next(error);
    }
};

// Delete alert (solo del propio usuario)
const alertsDelete = async (req, res = response, next) => {
    try {
        const { id } = req.params;

        const alert = await Alert.findById(id);
        if (!alert) {
            return res.status(404).json({ error: "Alert not found." });
        }
        if (!alert.user_id.equals(req.user._id)) {
            return res.status(403).json({ error: "No autorizado" });
        }

        await Alert.findByIdAndDelete(id);

        res.json({ msg: "Alert deleted", alert });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    alertsGet,
    alertsPost,
    alertsPut,
    alertsDelete
};
