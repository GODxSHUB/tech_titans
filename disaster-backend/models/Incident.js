const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  type: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  hasImage: { type: Boolean, default: false },
  status: { type: String, default: 'Pending' }, // Pending, Dispatched, Resolved
  timestamp: { type: Date, default: Date.now },
  imageBase64: { type: String, default: null } // Store the actual base64 image
});

module.exports = mongoose.model('Incident', incidentSchema);