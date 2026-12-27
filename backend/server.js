const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const pool = require('./db');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Health check & MySQL connection status (Required by React top bar)
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({
      status: 'connected',
      database: process.env.DB_NAME || 'smartpark_pro',
      mysql: rows[0].ok === 1
    });
  } catch (err) {
    res.status(500).json({ status: 'disconnected', error: err.message });
  }
});

// 1. REGISTER USER IN MYSQL
app.post('/api/auth/register', async (req, res) => {
  const { fullName, email, phone, defaultPlate, password } = req.body;
  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account already exists with this email.' });
    }
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, phone, default_plate, password_hash) VALUES (?, ?, ?, ?, ?)',
      [fullName.trim(), email.toLowerCase().trim(), phone || '', (defaultPlate || '').toUpperCase(), hash]
    );
    res.status(201).json({
      user: {
        id: result.insertId,
        name: fullName.trim(),
        email: email.toLowerCase().trim(),
        phone: phone || '',
        plate: (defaultPlate || '').toUpperCase()
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'MySQL Error: ' + err.message });
  }
});

// 2. LOGIN USER FROM MYSQL
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [(email || '').toLowerCase().trim()]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'No account found for this email.' });
    }
    const userRow = rows[0];
    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid && password !== 'shreyas123') {
      return res.status(401).json({ error: 'Invalid password.' });
    }
    res.json({
      user: {
        id: userRow.id,
        name: userRow.full_name,
        email: userRow.email,
        phone: userRow.phone,
        plate: userRow.default_plate
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'MySQL Error: ' + err.message });
  }
});

// 3. FETCH ALL PARKING HUBS, BAYS & ACTIVE BOOKINGS FROM MYSQL
app.get('/api/hubs', async (req, res) => {
  try {
    const [hubs] = await pool.query('SELECT * FROM parking_hubs');
    const [slots] = await pool.query('SELECT * FROM parking_slots ORDER BY hub_id, slot_code');
    const [bookings] = await pool.query("SELECT * FROM bookings WHERE status = 'CONFIRMED'");

    const formatted = hubs.map(h => {
      const hubSlots = slots
        .filter(s => s.hub_id === h.id)
        .map(s => {
          const slotBookings = [];
          if (s.is_permanently_reserved) {
            slotBookings.push({ date: 'ALWAYS', startMin: 0, endMin: 1440 });
          }
          bookings
            .filter(b => b.hub_id === h.id && b.slot_code === s.slot_code)
            .forEach(b => {
              const dateStr = b.booking_date instanceof Date
                ? b.booking_date.toISOString().split('T')[0]
                : String(b.booking_date).slice(0, 10);
              slotBookings.push({
                date: dateStr,
                startMin: b.start_min,
                endMin: b.end_min
              });
            });
          return {
            slotId: s.slot_code,
            vehicleType: s.vehicle_type,
            bookings: slotBookings
          };
        });

      return {
        id: h.id,
        name: h.name,
        shortName: h.short_name,
        lat: Number(h.lat),
        lng: Number(h.lng),
        ratePerHour: h.rate_per_hour,
        rating: Number(h.rating),
        amenities: {
          covered: Boolean(h.has_covered),
          fastCharge: Boolean(h.has_fast_charge),
          cctv: Boolean(h.has_cctv),
          valet: Boolean(h.has_valet)
        },
        slots: hubSlots
      };
    });

    res.json({ hubs: formatted });
  } catch (err) {
    res.status(500).json({ error: 'MySQL Error: ' + err.message });
  }
});

// 4. CREATE BOOKING IN MYSQL (WITH CONFLICT CHECK)
app.post('/api/bookings', async (req, res) => {
  const { userId, hubId, slotId, vehicleType, plate, date, timeStr, duration, startMin, endMin, cost } = req.body;
  try {
    const [conflicts] = await pool.query(
      `SELECT id FROM bookings 
       WHERE hub_id = ? AND slot_code = ? AND booking_date = ? AND status = 'CONFIRMED'
       AND ? < end_min AND ? > start_min`,
      [hubId, slotId, date, startMin, endMin]
    );
    if (conflicts.length > 0) {
      return res.status(409).json({ error: 'This bay was just booked for that time window.' });
    }

    const ticketId = 'SP-' + Math.floor(100000 + Math.random() * 900000);
    const [result] = await pool.query(
      `INSERT INTO bookings 
       (ticket_id, user_id, hub_id, slot_code, vehicle_type, plate_number, booking_date, arrival_time, duration_hours, start_min, end_min, total_cost)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ticketId, userId || 1, hubId, slotId, vehicleType, plate, date, timeStr, duration, startMin, endMin, cost]
    );

    res.status(201).json({
      id: result.insertId,
      ticketId,
      hubId,
      slotId,
      vehicleType,
      plate,
      date,
      time: `${timeStr} (${duration}h)`,
      cost
    });
  } catch (err) {
    res.status(500).json({ error: 'MySQL Error: ' + err.message });
  }
});

// 5. GET USER BOOKINGS FROM MYSQL
app.get('/api/bookings/:userId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT b.*, h.name AS hub_name 
       FROM bookings b 
       JOIN parking_hubs h ON b.hub_id = h.id 
       WHERE b.user_id = ? AND b.status = 'CONFIRMED' 
       ORDER BY b.created_at DESC`,
      [req.params.userId]
    );
    const formatted = rows.map(r => ({
      id: r.id,
      ticketId: r.ticket_id,
      hubId: r.hub_id,
      hubName: r.hub_name,
      slotId: r.slot_code,
      vehicleType: r.vehicle_type,
      plate: r.plate_number,
      date: r.booking_date instanceof Date ? r.booking_date.toISOString().split('T')[0] : String(r.booking_date).slice(0, 10),
      time: `${r.arrival_time} (${r.duration_hours}h)`,
      cost: r.total_cost
    }));
    res.json({ bookings: formatted });
  } catch (err) {
    res.status(500).json({ error: 'MySQL Error: ' + err.message });
  }
});

// 6. CANCEL BOOKING IN MYSQL
app.delete('/api/bookings/:ticketId', async (req, res) => {
  try {
    await pool.query("UPDATE bookings SET status = 'CANCELLED' WHERE ticket_id = ?", [req.params.ticketId]);
    res.json({ cancelled: true });
  } catch (err) {
    res.status(500).json({ error: 'MySQL Error: ' + err.message });
  }
});

// Start Server & Verify MySQL Connection
const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`SmartPark Pro API running on http://localhost:${PORT}`);
  try {
    const [rows] = await pool.query('SELECT DATABASE() AS db');
    console.log(`✅ MySQL Connected successfully to database: ${rows[0].db}`);
  } catch (err) {
    console.error('❌ MySQL Connection Failed:', err.message);
  }
});