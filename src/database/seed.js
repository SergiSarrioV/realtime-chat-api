const mongoose = require("mongoose");
const connectDB = require("../config/database_config");

const User = require("../models/user");
const Message = require("../models/message");
const Group = require("../models/group");
const Alert = require("../models/alert");
const Location = require("../models/location");
const Notification = require("../models/notification");
const Setting = require("../models/setting");

const seedData = async () => {
    await connectDB();

    console.log("🌱 Agregando datos de prueba...");

    // Eliminar datos existentes
    await User.deleteMany({});
    await Message.deleteMany({});
    await Group.deleteMany({});
    await Alert.deleteMany({});
    await Location.deleteMany({});
    await Notification.deleteMany({});
    await Setting.deleteMany({});

    // Crear usuario de prueba
    const user1 = await User.create({
        name: "test_user",
        email: "test@example.com",
        phone: "123456789",
        password: "password123"
    });

    // Crear mensaje de prueba
    const message1 = await Message.create({
        sender_id: user1._id,
        receiver_id: user1._id,
        content: "¡Hola, este es un mensaje de prueba!",
        message_type: "text",
        status: "sent"
    });

    // Crear un grupo
    const group1 = await Group.create({
        name: "Grupo de prueba",
        admin_id: user1._id,
        members: [{ user_id: user1._id, role: "admin" }]
    });

    // Crear una alerta
    const alert1 = await Alert.create({
        user_id: user1._id,
        related_id: message1._id,
        related_type: "message",
        alert_type: { name: "emergency", description: "Alerta de prueba" },
        alert_level: "red"
    });

    // Crear una ubicación
    const location1 = await Location.create({
        sender_id: user1._id,
        receiver_id: user1._id,
        latitude: 40.7128,
        longitude: -74.0060,
        accuracy: 5
    });

    // Crear una notificación
    const notification1 = await Notification.create({
        user_id: user1._id,
        message_id: message1._id,
        type: "message",
        read: false
    });

    // Crear configuración de usuario
    const setting1 = await Setting.create({
        user_id: user1._id,
        notifications: { enabled: true, sound: true, vibration: true }
    });

    console.log("✅ Datos de prueba agregados con éxito.");
    mongoose.connection.close();
};

seedData().catch(error => console.error("❌ Error en seed data:", error));
