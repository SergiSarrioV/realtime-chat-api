const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    sender_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    receiver_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    content: { type: String, required: function () { return this.message_type !== 'location'; } },
    message_type: { type: String, enum: ["text", "voice", "image", "video", "location"], required: true },
    location_data: {
        latitude: { type: Number },
        longitude: { type: Number },
        accuracy: { type: Number }
    },
    status: { type: String, enum: ["sent", "delivered", "read"], default: "sent" }
}, { timestamps: true });

module.exports = mongoose.model('Message', MessageSchema); 
