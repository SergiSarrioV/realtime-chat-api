const Setting = require('../models/setting');
const User = require('../models/user');

// Obtener ajustes de un usuario
const getSettings = async (req, res, next) => {
    const { user_id } = req.params;

    if (req.user.id !== user_id) {
        return res.status(403).json({ error: 'No autorizado' });
    }

    try {
        const settings = await Setting.findOne({ user_id });

        if (!settings) {
            return res.status(404).json({ error: 'Ajustes no encontrados' });
        }

        res.json({ settings });
    } catch (error) {
        next(error);
    }
};

// Actualizar ajustes de un usuario
const updateSettings = async (req, res, next) => {
    const { user_id } = req.params;
    const { notifications, privacy } = req.body;

    if (req.user.id !== user_id) {
        return res.status(403).json({ error: 'No autorizado' });
    }

    try {
        const settings = await Setting.findOneAndUpdate(
            { user_id },
            { notifications, privacy },
            { new: true, runValidators: true }
        );

        if (!settings) {
            return res.status(404).json({ error: 'Ajustes no encontrados' });
        }

        res.json({ settings });
    } catch (error) {
        next(error);
    }
};

module.exports = { getSettings, updateSettings };