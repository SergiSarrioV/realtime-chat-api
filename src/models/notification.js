const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    message_id: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    type: { type: String, enum: ["message", "alert", "reminder"], required: true },
    read: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model("Notification", NotificationSchema);

