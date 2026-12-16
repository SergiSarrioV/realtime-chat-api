const Message = require('../models/message');
const User = require('../models/user');

// Enviar mensaje
const sendMessage = async (req, res, next) => {
    // La identidad del emisor proviene del token (validate_jwt), nunca del body.
    const sender_id = req.user.id;
    const { receiver_id, content, message_type, location_data } = req.body;
    try {
        const receiver = await User.findById(receiver_id);

        if (!receiver) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        const message = new Message({ sender_id, receiver_id, content, message_type, location_data });
        await message.save();

        res.json({ message });
    } catch (error) {
        next(error);
    }
};

// Obtener mensajes entre dos usuarios
const getMessages = async (req, res, next) => {
    const { user1_id, user2_id } = req.params;

    // Solo puedes leer conversaciones en las que participas.
    if (req.user.id !== user1_id && req.user.id !== user2_id) {
        return res.status(403).json({ error: 'No autorizado: no participas en esta conversación' });
    }

    try {
        const messages = await Message.find({
            $or: [
                { sender_id: user1_id, receiver_id: user2_id },
                { sender_id: user2_id, receiver_id: user1_id }
            ]
        }).sort({ createdAt: 1 });

        res.json({ messages });
    } catch (error) {
        next(error);
    }
};

module.exports = { sendMessage, getMessages };