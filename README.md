# SmartPark Pro — Full-Stack React.js + Node.js/Express + MySQL Edition

## Folder Structure
- `database/schema.sql` — MySQL database schema (`users`, `parking_hubs`, `parking_slots`, `bookings`) and default seed data for **Shreyas Hakare**.
- `backend/` — Node.js + Express + `mysql2` REST API connecting the React frontend to MySQL (`localhost:5000`).
- `frontend/` — React.js (Vite) single-step wizard application with modern glassmorphic CSS (`Plus Jakarta Sans` + `JetBrains Mono`).

## Quick Start in VS Code

### 1. Import the MySQL Database
Run `database/schema.sql` in MySQL Workbench or MySQL CLI:
```bash
mysql -u root -p < database/schema.sql
```
Update `backend/.env` with your MySQL `DB_PASSWORD`.

### 2. Start the Node.js + MySQL Backend
```bash
cd backend
npm install
npm start
```

### 3. Start the React.js Frontend
Open a second terminal in VS Code:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
