# Farm Automate System – Smart Irrigation and Animal Intrusion Detection System

**Farm Automate System** is a full-stack agricultural monitoring, automated irrigation, and perimeter security web application built with **React.js (Vite)**, **Tailwind CSS**, **Recharts**, **jsPDF**, **Node.js**, **Express.js**, and **MySQL (`mysql2` + Sequelize ORM)**.

> **Current Mode: Frontend-Only Demonstration Mode (`VITE_USE_BACKEND=false`)**  
> For faculty presentation and instant standalone evaluation, the frontend currently runs **100% independently in the browser** using realistic simulated telemetry and `localStorage` persistence.  
> **Note:** The Express + MySQL backend (`backend/`) and ESP8266/Arduino hardware API layer are **temporarily bypassed, not permanently removed**, so full backend and microcontroller integration can be restored anytime.

---

## Key Features (Frontend Demo Mode)

1. **Dashboard**:
   - Displays initial demo metrics: **34% soil moisture**, **29°C temperature**, **68% humidity**, **Pump OFF**, **Automatic** irrigation mode, **1,250 L** water used today, **3** animal detections today, **Active** security status, and **Today at 09:30 AM** last irrigation.
   - Includes a 24-hour soil moisture trend chart, weather advisory, field moisture snapshot, recent activity feed, pump cycle log, **Generate Sample Data**, and **Reset Demo Data** (with confirmation).
2. **Soil Moisture Monitoring & History**:
   - Pre-populated with **14 days of hourly readings** across four crops: **Wheat**, **Tomato**, **Sugarcane**, and **Cotton**.
   - Shows current moisture percentage, Dry/Normal/Wet status, last sensor update timestamp, average/min/max stats, field-wise comparison bar chart, hourly/daily/weekly/monthly charts, field/status/date filters, and working **CSV & PDF exports**.
3. **Irrigation Management**:
   - Interactive **Automatic / Manual** mode switching, configurable min/max moisture thresholds and flow rates per field, mandatory safety confirmation modal for manual pump activation, simulated ON/OFF pump controls, start/stop timestamps, cycle duration, estimated water consumption, and daily/weekly/monthly pump running hours.
   - Automatic threshold control starts/stops simulated pumps whenever simulated moisture crosses field limits.
4. **Animal Intrusion Detection & Farm Security**:
   - 14 realistic sample detection events across 4 farm zones using **PIR**, **IR**, and **Laser** sensor types with unique Event IDs (`DET-YYYYMMDD-XXXXXX`), alarm ON/OFF status, notification delivery status, and alert acknowledgement.
   - Includes a **Simulate Animal Intrusion** button that creates a new event, activates the zone alarm, and adds notifications. *(Hardware scope note: PIR/IR/Laser sensors detect motion/beam interruption only and never claim animal species identification.)*
5. **Weather Forecast (`DEMO WEATHER`)**:
   - Clearly labelled simulated weather telemetry (`29°C`, `68%` humidity, wind speed, rainfall probability), 7-day forecast, stored weather history, and moisture-aware irrigation recommendations.
6. **Notification Centre**:
   - Sample alerts for low moisture, pump started, pump stopped, animal intrusion, alarm activated, sensor disconnected, and rain forecast, with type/severity/read filters, mark-read, mark-all-read, and acknowledge actions.
7. **Analytics & Reports**:
   - Interactive daily, weekly, and monthly charts for soil moisture, water consumption, pump running hours, irrigation cycles, and animal intrusion frequency, with CSV and PDF report downloads.
8. **Farm & Crop Management**:
   - 2 sample farms (`Green Valley Farm` and `Riverbend Agro Estate`) and 4 fields (`Wheat`, `Tomato`, `Sugarcane`, `Cotton`) with full add, edit, and delete support persisted in `localStorage`.
9. **Devices & Sensors**:
   - Simulated registry for soil moisture probes, PIR sensors, IR/Laser beams, ESP8266 hubs, and pump controllers with online/offline toggling, last communication timestamps, and device registration.
10. **Settings**:
    - Farmer profile, default moisture thresholds, notification preferences, **Demo Simulation ON/OFF** toggle, **Generate Sample Data**, and **Reset Demo Data** with confirmation.

---

## Quick Start (Frontend-Only Demo — No Backend or Database Required)

### Prerequisites
- **Node.js** v18+
- **npm** v9+

### Run Locally
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.  
The app opens directly in **Demo Mode** as the demo farmer (`Rajesh Patil` / `demo@smartfarm.io`) with 14 days of pre-loaded sample data persisted in `localStorage`.

### Production Build
```bash
cd frontend
npm run build
npm run preview
```

---

## Folder Structure

```text
├── README.md
├── render.yaml                      # Preserved Render deployment config (inactive in frontend-only demo)
├── frontend/
│   ├── .env                         # VITE_USE_BACKEND=false (frontend-only demo mode)
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── demo/
│       │   ├── demoData.js          # 14-day realistic farm, moisture, pump, intrusion & weather generator
│       │   ├── storageService.js    # localStorage persistence, reset & state change events
│       │   └── demoService.js       # Client-side API adapter & live browser simulator
│       ├── api/client.js            # Routes requests to demoService when VITE_USE_BACKEND !== 'true'
│       ├── components/              # Layout, ProtectedRoute, Modal, StatusBadge
│       ├── context/                 # AuthContext (auto demo session + simulator loop), LanguageContext
│       ├── pages/                   # Dashboard, Moisture, Irrigation, Animal Detection, Weather, etc.
│       └── utils/exportReports.js   # CSV & PDF exporters
└── backend/                         # Preserved Node.js + Express + MySQL (Sequelize) API (bypassed in demo mode)
```

---

## Restoring Backend & Hardware Integration Later

The Node.js/Express/MySQL backend in `backend/` and the ESP8266/Arduino endpoints (`/api/device/*`) are preserved intact:
1. Configure MySQL credentials and `JWT_SECRET` in `backend/.env` (see `backend/.env.example`).
2. Run backend setup:
   ```bash
   cd backend
   npm install
   npm run migrate
   npm run seed
   npm run dev
   ```
3. In `frontend/.env`, set:
   ```env
   VITE_USE_BACKEND=true
   VITE_API_URL=http://localhost:5000/api
   ```
4. Restart `npm run dev` in `frontend/`.
