-- SmartPark Pro Full-Stack MySQL Database Schema & Seed Data
CREATE DATABASE IF NOT EXISTS smartpark_pro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smartpark_pro;

-- 1. Users / Drivers Table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(30),
  default_plate VARCHAR(30),
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Parking Hubs / Facilities Table
CREATE TABLE IF NOT EXISTS parking_hubs (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  short_name VARCHAR(60) NOT NULL,
  lat DECIMAL(10, 6) NOT NULL,
  lng DECIMAL(10, 6) NOT NULL,
  rate_per_hour INT NOT NULL,
  rating DECIMAL(2, 1) DEFAULT 4.5,
  has_covered TINYINT(1) DEFAULT 1,
  has_fast_charge TINYINT(1) DEFAULT 0,
  has_cctv TINYINT(1) DEFAULT 1,
  has_valet TINYINT(1) DEFAULT 0
);

-- 3. Individual Parking Bays / Slots Table
CREATE TABLE IF NOT EXISTS parking_slots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hub_id VARCHAR(32) NOT NULL,
  slot_code VARCHAR(20) NOT NULL,
  vehicle_type ENUM('two_wheeler', 'sedan', 'suv', 'ev', 'commercial', 'accessible') NOT NULL,
  is_permanently_reserved TINYINT(1) DEFAULT 0,
  FOREIGN KEY (hub_id) REFERENCES parking_hubs(id) ON DELETE CASCADE,
  UNIQUE KEY unique_hub_slot (hub_id, slot_code)
);

-- 4. Reservations / Bookings Table
CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id VARCHAR(32) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  hub_id VARCHAR(32) NOT NULL,
  slot_code VARCHAR(20) NOT NULL,
  vehicle_type VARCHAR(40) NOT NULL,
  plate_number VARCHAR(30) NOT NULL,
  booking_date DATE NOT NULL,
  arrival_time VARCHAR(10) NOT NULL,
  duration_hours INT NOT NULL,
  start_min INT NOT NULL,
  end_min INT NOT NULL,
  total_cost INT NOT NULL,
  status ENUM('CONFIRMED', 'CANCELLED') DEFAULT 'CONFIRMED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (hub_id) REFERENCES parking_hubs(id) ON DELETE CASCADE
);

-- Seed Default Driver: Shreyas Hakare (Password: shreyas123)
INSERT IGNORE INTO users (id, full_name, email, phone, default_plate, password_hash) VALUES
(1, 'Shreyas Hakare', 'shreyas.hakare@smartpark.io', '+91 98450 11223', 'KA-23-1923', '$2a$10$7EqJtq98hPqEX7fNZaFWoOhi5m5F5x/8cM5N0qE1M8vX9y2q1K6W2');

-- Seed Parking Hubs
INSERT IGNORE INTO parking_hubs (id, name, short_name, lat, lng, rate_per_hour, rating, has_covered, has_fast_charge, has_cctv, has_valet) VALUES
('hub-1', 'BVB Campus Smart Deck', 'BVB Deck', 15.366100, 75.122500, 30, 4.8, 1, 1, 1, 0),
('hub-2', 'Vidya Nagar Plaza Basement', 'VN Plaza', 15.362000, 75.126800, 40, 4.5, 1, 0, 1, 1),
('hub-3', 'Urban Oasis Multi-Level Parking', 'Urban Oasis', 15.352400, 75.111800, 50, 4.9, 1, 1, 1, 1),
('hub-4', 'Unakal Lakefront Park & Ride', 'Unakal Hub', 15.379200, 75.116500, 20, 4.3, 0, 0, 1, 0),
('hub-5', 'Hubballi Central Station Lot', 'Central Stn', 15.345800, 75.143200, 35, 4.4, 1, 0, 1, 0),
('hub-6', 'Gokul Airport Express Lot', 'Airport Lot', 15.361700, 75.084900, 60, 4.7, 1, 1, 1, 1),
('hub-7', 'IT Park Tech Tower Garage', 'IT Tower', 15.374000, 75.109000, 45, 4.6, 1, 1, 1, 0),
('hub-8', 'Dharwad Jubilee Multi-Deck', 'Jubilee Hub', 15.458900, 75.007800, 25, 4.5, 0, 1, 1, 0);

-- Seed Bays across Hubs
INSERT IGNORE INTO parking_slots (hub_id, slot_code, vehicle_type, is_permanently_reserved) VALUES
('hub-1','A-01','two_wheeler',1),('hub-1','A-02','sedan',1),('hub-1','A-03','ev',1),('hub-1','A-04','accessible',0),
('hub-1','A-05','two_wheeler',0),('hub-1','A-06','sedan',0),('hub-1','A-07','ev',0),('hub-1','A-08','accessible',0),
('hub-1','A-09','two_wheeler',0),('hub-1','A-10','sedan',0),('hub-1','A-11','ev',0),('hub-1','A-12','accessible',0),

('hub-2','B-01','sedan',1),('hub-2','B-02','suv',1),('hub-2','B-03','ev',1),('hub-2','B-04','sedan',1),
('hub-2','B-05','suv',1),('hub-2','B-06','ev',1),('hub-2','B-07','sedan',1),('hub-2','B-08','suv',1),
('hub-2','B-09','ev',1),('hub-2','B-10','sedan',1),('hub-2','B-11','suv',1),('hub-2','B-12','ev',0),

('hub-3','C-01','two_wheeler',1),('hub-3','C-02','sedan',1),('hub-3','C-03','suv',1),('hub-3','C-04','ev',1),
('hub-3','C-05','commercial',1),('hub-3','C-06','accessible',0),('hub-3','C-07','two_wheeler',0),('hub-3','C-08','sedan',0),
('hub-3','C-09','suv',0),('hub-3','C-10','ev',0),('hub-3','C-11','commercial',0),('hub-3','C-12','accessible',0),

('hub-4','D-01','two_wheeler',1),('hub-4','D-02','sedan',1),('hub-4','D-03','suv',0),('hub-4','D-04','commercial',0),
('hub-4','D-05','two_wheeler',0),('hub-4','D-06','sedan',0),('hub-4','D-07','suv',0),('hub-4','D-08','commercial',0),

('hub-5','E-01','two_wheeler',1),('hub-5','E-02','sedan',1),('hub-5','E-03','suv',1),('hub-5','E-04','commercial',0),
('hub-5','E-05','accessible',0),('hub-5','E-06','two_wheeler',0),('hub-5','E-07','sedan',0),('hub-5','E-08','suv',0),

('hub-6','F-01','sedan',1),('hub-6','F-02','suv',1),('hub-6','F-03','ev',1),('hub-6','F-04','commercial',0),
('hub-6','F-05','sedan',0),('hub-6','F-06','suv',0),('hub-6','F-07','ev',0),('hub-6','F-08','commercial',0),

('hub-7','G-01','two_wheeler',1),('hub-7','G-02','sedan',1),('hub-7','G-03','ev',0),('hub-7','G-04','accessible',0),
('hub-7','G-05','two_wheeler',0),('hub-7','G-06','sedan',0),('hub-7','G-07','ev',0),('hub-7','G-08','accessible',0),

('hub-8','H-01','two_wheeler',1),('hub-8','H-02','sedan',1),('hub-8','H-03','suv',0),('hub-8','H-04','commercial',0),
('hub-8','H-05','two_wheeler',0),('hub-8','H-06','sedan',0),('hub-8','H-07','suv',0),('hub-8','H-08','commercial',0);
