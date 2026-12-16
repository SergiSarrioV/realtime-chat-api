const mongoose = require("mongoose");

const AlertSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    related_id: { type: mongoose.Schema.Types.ObjectId, required: true },
    related_type: { type: String, enum: ["message", "location", "call", "event"], required: true },
    alert_type: {
        name: { type: String, enum: ["emergency", "warning", "info", "reminder"], required: true },
        description: { type: String }
    },
    alert_action: {
        vibration: { type: Boolean, default: false },
        sound: { type: Boolean, default: false },
        popup: { type: Boolean, default: false }
    },
    alert_level: { type: String, enum: ["red", "yellow", "blue", "violet"], required: true }
}, { timestamps: true });

module.exports = mongoose.model("Alert", AlertSchema);

