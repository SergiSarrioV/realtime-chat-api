const mongoose = require("mongoose");

const SettingSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    notifications: {
        enabled: { type: Boolean, default: true },
        sound: { type: Boolean, default: true },
        vibration: { type: Boolean, default: true }
    },
    privacy: {
        last_seen: { type: String, enum: ["everyone", "contacts", "nobody"], default: "everyone" },
        profile_photo: { type: String, enum: ["everyone", "contacts", "nobody"], default: "everyone" 
}
    }
}, { timestamps: true });

module.exports = mongoose.model("Setting", SettingSchema);

