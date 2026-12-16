const User = require('../models/user');
const logger = require('../config/logger');

const addContactPost = async (req, res, next) => {
    const { phone } = req.body;
    const userId = req.user.id; // Extraído del token JWT

    try {
        // Verificar que el usuario solicitante exista
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }

        // Buscar el usuario a agregar usando el número de teléfono
        const contactUser = await User.findOne({ phone });
        if (!contactUser) {
            return res.status(404).json({ error: 'El contacto no existe.' });
        }

        // Verificar que el contacto no se encuentre ya agregado en la lista
        const alreadyAdded = user.contacts.some(
            contact => contact.contact_id.toString() === contactUser._id.toString()
        );
        if (alreadyAdded) {
            return res.status(400).json({ error: 'El contacto ya ha sido agregado.' });
        }

        // Agregar el contacto (los campos muted, blocked y favorite tomarán sus valores por defecto)
        user.contacts.push({ contact_id: contactUser._id });
        await user.save();

        return res.status(200).json({ msg: 'Contacto agregado correctamente.', user });
    } catch (error) {
        next(error);
    }
};

const getUserContacts = async (req, res, next) => {
    const userId = req.params.id;

    try {
        // Si deseas que solo el usuario pueda ver sus propios contactos, valida que el ID del token coincida
        if (req.user.id !== userId) {
            return res.status(403).json({ error: 'No tienes permisos para ver los contactos de este usuario.' });
        }

        // Buscar el usuario y popular la información de los contactos
        const user = await User.findById(userId).populate('contacts.contact_id', 'name phone email profile_picture status');
        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }

        return res.status(200).json({ contacts: user.contacts });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    addContactPost,
    getUserContacts
};
