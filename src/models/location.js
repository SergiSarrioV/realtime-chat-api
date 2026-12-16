const mongoose = require("mongoose");

const LocationSchema = new mongoose.Schema({
    sender_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receiver_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    accuracy: { type: Number },
    speed: { type: Number }
}, { timestamps: true });

LocationSchema.index({ sender_id: 1, created_at: -1 });

module.exports = mongoose.model("Location", LocationSchema);

