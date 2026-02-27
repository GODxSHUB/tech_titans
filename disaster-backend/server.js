const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const Incident = require('./models/Incident'); // Import our new database schema

const app = express();
const server = http.createServer(app);

const io = new Server(server, { 
  cors: { origin: "*" },
  maxHttpBufferSize: 50 * 1024 * 1024 // 50MB to handle large base64 images
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// --- MONGODB CONNECTION ---
// Note: We will replace this string with your real MongoDB cloud password in the next step!
const MONGO_URI = "mongodb+srv://shubh_ft:8210249239@disaster01.3v1nwrd.mongodb.net/?appName=disaster01";

mongoose.connect(MONGO_URI)
  .then(() => console.log('🗄️ Successfully connected to MongoDB!'))
  .catch((err) => console.log('❌ MongoDB Connection Error: ', err));

io.on('connection', (socket) => {
  console.log(`💻 A Dashboard connected: ${socket.id}`);

  // Relays the acknowledgment from Dashboard back to the Mobile App
  socket.on('acknowledge_alert', () => {
    io.emit('help_on_the_way');
  });
  
  // When a dashboard connects, instantly send them all past emergencies from the database!
  Incident.find().sort({ timestamp: -1 }).limit(50).then(pastIncidents => {
    socket.emit('load_past_incidents', pastIncidents);
  });
});

// A simple homepage so we know the server is alive
app.get('/', (req, res) => {
  res.send("<h2>🚨 Disaster Backend Server is live and listening!</h2>");
});


// --- THE API ENDPOINT ---
app.post('/api/incidents', async (req, res) => {
  try {
    const { type, lat, lng, imageBase64 } = req.body;
    console.log(`\n🚨 NEW EMERGENCY RECEIVED! Type: ${type}`);
    console.log(`📷 Image received: ${imageBase64 ? `YES (${(imageBase64.length / 1024).toFixed(2)} KB)` : 'NO'}`);

    // 1. Save the new emergency to the Database permanently
    const newIncident = new Incident({
      type,
      lat,
      lng,
      imageBase64: imageBase64 || null,
      hasImage: !!imageBase64
    });
    
    const savedIncident = await newIncident.save();
    console.log(`✅ Saved to DB with ID: ${savedIncident._id}`);

    // 2. Broadcast the saved incident to the Dashboard (convert to plain JS object)
    const incidentData = savedIncident.toObject();
    console.log(`📡 Broadcasting with image: ${incidentData.imageBase64 ? 'YES' : 'NO'}`);
    io.emit('new_emergency', incidentData);

    res.status(200).json({ success: true, message: "Alert saved and dispatched!" });
  } catch (error) {
    console.error("Failed to save incident:", error);
    res.status(500).json({ success: false, message: "Database error" });
  }
});

// const PORT = 3002;
// server.listen(PORT, '0.0.0.0', () => {
//   console.log(`🚀 Disaster Server is running on port ${PORT}...`);
// });

// Cloud platforms assign a dynamic PORT, or we default to 3000 for local testing
const PORT = process.env.PORT || 3002;
server.listen(PORT, () => {
  console.log(`🚀 Disaster Server is running on port ${PORT}...`);
});



































// const express = require('express');
// const http = require('http');
// const { Server } = require('socket.io');
// const cors = require('cors');

// // 1. Setup the Server
// const app = express();
// const server = http.createServer(app);

// // 2. Setup WebSockets (For the real-time dashboard)
// const io = new Server(server, {
//   cors: { origin: "*" }
// });

// // 3. Middlewares (To understand the JSON and large images coming from the app)
// app.use(cors());
// app.use(express.json({ limit: '50mb' })); // Large limit so photo uploads don't crash it

// // 4. Listen for Dashboard connections (We will use this in the next phase)
// io.on('connection', (socket) => {
//   console.log(`💻 A Dashboard connected: ${socket.id}`);
// });

// // 5. THE API ENDPOINT: This is where the mobile app sends the data!
// app.post('/api/incidents', (req, res) => {
//   const { type, lat, lng, imageBase64 } = req.body;

//   console.log(`\n🚨 NEW EMERGENCY RECEIVED!`);
//   console.log(`Type: ${type}`);
//   console.log(`Location: Lat ${lat}, Lng ${lng}`);
//   if (imageBase64) console.log(`Photo Attached: YES`);

//   // Instantly forward this data to any connected Authority Dashboards
//   io.emit('new_emergency', { 
//     id: Date.now(),
//     type, 
//     lat, 
//     lng, 
//     hasImage: !!imageBase64 
//   });

//   // Reply back to the mobile app saying "We got it!"
//   res.status(200).json({ success: true, message: "Alert processed!" });
// });

// // 6. Start the Server
// const PORT = 3000;
// server.listen(PORT, '0.0.0.0', () => {
//   console.log(`🚀 Disaster Server is running and listening on port ${PORT}...`);
// });




