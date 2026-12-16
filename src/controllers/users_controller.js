const { response, request } = require('express');
const bcryptjs = require('bcryptjs');
const logger = require('../config/logger');
const socketManager = require('../sockets/socketManager'); // Importar socketManager

const User = require('../models/user');

// Post users
const usersPost = async(req, res = response, next) => {
    try{
        // Get data from body. El registro abierto crea una cuenta SIN empresa
        // (company_id/company_role quedan null por defecto): es la vía de alta del
        // dueño de una empresa, que luego crea la Company. Los trabajadores NO se
        // registran aquí, entran por invitación (POST /api/invitations/accept).
        const { name, email, phone, password } = req.body;
        const user = new User({ name, email, phone, password });

        // Unicidad en el pool sin empresa (company_id: null), coherente con el índice
        // compuesto {company_id, email}/{company_id, phone}: un email puede repetirse
        // en empresas distintas, pero no entre cuentas sin empresa.
        const existingUser = await User.findOne({ company_id: null, $or: [{ email }, { phone }] });
        if (existingUser) {
            logger.info("Email or phone already exists.");

            // Emitir evento de reconexión
            const userId = existingUser._id;
            socketManager.io.emit('reconnect', { userId });

            return res.status(400).json({
                error: "Email or phone already exists."
            });
        }

        // Encrypt password
        const salt = bcryptjs.genSaltSync();
        user.password = bcryptjs.hashSync(password, salt);

        // Save in DB
        await user.save();

        // Register user in socket
        try {
            logger.info("Registering user in socket: OK");

            const userId = user._id; // Conectar mediante _id MongoDB para que sea único.
            socketManager.io.emit('register', { userId });
        }catch (error) {
            logger.error(`Error registering user in socket: ${error.message || error}`);
        }

        // Response
        res.json({
            user
        });

    } catch (error) {
        next(error);
    }
}

// Get contacts
const usersGetContacts = async(req, res = response, next) => {
    try {
        // req.user se asigna en el middleware validate_jwt
        const user = await User.findById(req.user._id)
          .populate('contacts.contact_id', 'name phone status'); 
          // Popula los campos que te interesen
    
        if (!user) {
          return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        return res.json({ contacts: user.contacts });
      } catch (error) {
        next(error);
      }
}

// Update user
const usersUpdate = async (req, res = response, next) => {
    const { id } = req.params;
    const { _id, password, ...rest } = req.body;

    // Solo puedes actualizar tu propio usuario.
    if (id !== req.user.id) {
        return res.status(403).json({ error: 'No autorizado' });
    }

    try {
        // If password is provided, encrypt it
        if (password) {
            const salt = bcryptjs.genSaltSync();
            rest.password = bcryptjs.hashSync(password, salt);
        }

        const user = await User.findByIdAndUpdate(id, rest, { new: true });

        res.json({ user });
    } catch (error) {
        next(error);
    }
}

// Delete contact
const deleteContact = async (req, res = response, next) => {
    const { user_id, contact_id } = req.params;

    // Solo puedes modificar tus propios contactos.
    if (user_id !== req.user.id) {
        return res.status(403).json({ error: 'No autorizado' });
    }

    try {
        if (user_id === contact_id) {
            return res.status(400).json({ error: 'No puedes eliminarte a ti mismo de tus contactos' });
        }

        const user = await User.findById(user_id);

        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        user.contacts = user.contacts.filter(contact => !contact.contact_id.equals(contact_id));
        await user.save();

        res.json({ msg: 'Contacto eliminado' });
    } catch (error) {
        next(error);
    }
}

// Delete user
const deleteUser = async (req, res = response, next) => {
    const { id } = req.params;

    // Solo puedes eliminar tu propio usuario.
    if (id !== req.user.id) {
        return res.status(403).json({ error: 'No autorizado' });
    }

    try {
        const user = await User.findByIdAndDelete(id);

        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.json({ msg: 'Usuario eliminado' });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    usersPost,
    usersGetContacts,
    usersUpdate,
    deleteContact,
    deleteUser
}