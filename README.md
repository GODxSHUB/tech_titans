# Tech Titans — Disaster Response System

A 3-part system for reporting emergencies from a mobile app and viewing/responding to them in real time from an authority dashboard.

## Repository structure

- `disaster-app/`: Expo React Native mobile app (citizen reporting + live “help on the way” updates)
- `authority-dashboard/`: React web dashboard (real-time alerts + map view)
- `disaster-backend/`: Node.js + Express + Socket.IO backend with MongoDB persistence

## How it works (high level)

- **Mobile app → Backend (HTTP)**: sends incident details (type, location, optional image) to `POST /api/incidents`
- **Backend → Dashboard (Socket.IO)**: broadcasts `new_emergency` events in real time
- **Dashboard → Backend (Socket.IO)**: sends `acknowledge_alert`
- **Backend → Mobile app (Socket.IO)**: broadcasts `help_on_the_way`

## Prerequisites

- Node.js (LTS recommended)
- npm
- Expo (for running the mobile app)
- MongoDB (Atlas or local)

## Run locally

### 1) Backend (`disaster-backend`)

```bash
cd disaster-backend
npm install
node server.js
```

The server listens on `PORT` (defaults to `3002`).

### 2) Authority dashboard (`authority-dashboard`)

```bash
cd authority-dashboard
npm install
npm start
```

### 3) Mobile app (`disaster-app`)

```bash
cd disaster-app
npm install
npx expo start
```

## Configuration (important)

The mobile app and dashboard currently point to a hosted backend URL by default. For local development, update:

- `authority-dashboard/src/App.js`: Socket.IO server URL
- `disaster-app/app/(tabs)/index.tsx`: `SERVER_URL` (HTTP endpoint) and Socket.IO server URL

For local backend, they should typically look like:

- Socket.IO: `http://localhost:3002`
- Incidents API: `http://localhost:3002/api/incidents`

## Notes

- Don’t commit secrets. Prefer environment variables for database credentials and API keys.

Made with love — Team tech_titans

