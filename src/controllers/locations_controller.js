const Location = require('../models/location');
const User = require('../models/user');
const Group = require('../models/group');

// Enviar ubicación
const sendLocation = async (req, res) => {
    const { sender_id, receiver_id, latitude, longitude, accuracy, speed } = req.body;
    try {
        const sender = await User.findById(sender_id);
        const receiver = await User.findById(receiver_id);

        if (!sender || !receiver) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        const location = new Location({ sender_id, receiver_id, latitude, longitude, accuracy, speed });
        await location.save();

        res.json({ location });
    } catch (error) {
        res.status(500).json({ error: 'Error al enviar la ubicación' });
    }
};

// Obtener ubicaciones entre dos usuarios
const getLocations = async (req, res) => {
    const { user1_id, user2_id } = req.params;
    try {
        const locations = await Location.find({
            $or: [
                { sender_id: user1_id, receiver_id: user2_id },
                { sender_id: user2_id, receiver_id: user1_id }
            ]
        }).sort({ createdAt: 1 });

        res.json({ locations });
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener las ubicaciones' });
    }
};

// Enviar ubicación a un grupo
const sendLocationGroup = async (req, res) => {
    const { sender_id, group_id, latitude, longitude, accuracy, speed } = req.body;
    try {
        const sender = await User.findById(sender_id);
        const group = await Group.findById(group_id);

        if (!sender || !group) {
            return res.status(404).json({ error: 'Usuario o grupo no encontrado' });
        }

        const locationPromises = group.members.map(member => {
            return new Location({ sender_id, receiver_id: member.user_id, latitude, longitude, accuracy, speed }).save();
        });

        const locations = await Promise.all(locationPromises);

        res.json({ locations });
    } catch (error) {
        res.status(500).json({ error: 'Error al enviar la ubicación al grupo' });
    }
};

// Obtener ubicaciones de un usuario en un grupo
const getLocationsFromGroup = async (req, res) => {
    const { group_id, user_id } = req.params;
    try {
        const locations = await Location.find({
            sender_id: user_id,
            receiver_id: { $in: (await Group.findById(group_id)).members.map(member => member.user_id) }
        }).sort({ createdAt: 1 });

        res.json({ locations });
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener las ubicaciones del grupo' });
    }
};

module.exports = { sendLocation, getLocations, sendLocationGroup, getLocationsFromGroup };