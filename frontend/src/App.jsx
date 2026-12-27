import React, { useState, useEffect, useMemo } from 'react';
import { SpatialEngine, haversineKm } from './utils/spatialEngine';
import { PRESET_LOCATIONS, VEHICLE_LABELS, INITIAL_FALLBACK_HUBS } from './utils/fallbackData';

const API_BASE = 'http://localhost:5000/api';

export default function App() {
  // Database Connection Status
  const [dbConnected, setDbConnected] = useState(false);

  // Auth & Navigation State
  const [user, setUser] = useState(null);
  const [step, setStep] = useState(0); // 0=Auth, 1=Location/Vehicle, 2=Search Prefs, 3=2D Bay Map, 4=Gate Pass
  const [authTab, setAuthTab] = useState('login');
  const [authError, setAuthError] = useState('');

  // Auth Forms (Defaulted to Shreyas Hakare)
  const [loginEmail, setLoginEmail] = useState('shreyas.hakare@smartpark.io');
  const [loginPassword, setLoginPassword] = useState('shreyas123');
  const [regName, setRegName] = useState('Shreyas Hakare');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+91 98450 11223');
  const [regPlate, setRegPlate] = useState('KA-23-1923');
  const [regPassword, setRegPassword] = useState('');

  // Step 1: Location & Vehicle State
  const [locationMode, setLocationMode] = useState('preset'); // 'preset' | 'live' | 'custom'
  const [presetKey, setPresetKey] = useState('hubballi_central');
  const [customName, setCustomName] = useState('Tolankere Garden Gate');
  const [customLat, setCustomLat] = useState(15.3680);
  const [customLng, setCustomLng] = useState(75.1210);
  const [userCoords, setUserCoords] = useState({ lat: 15.3647, lng: 75.1240, label: 'Vidya Nagar / BVB Hub' });
  const [gpsMessage, setGpsMessage] = useState('');

  const [vehicleType, setVehicleType] = useState('sedan');
  const [plateNumber, setPlateNumber] = useState('KA-23-1923');
  const [parkDate, setParkDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [parkTime, setParkTime] = useState('10:30');
  const [duration, setDuration] = useState(2);
  const [prefs, setPrefs] = useState({ covered: false, fastCharge: false, cctv: false, valet: false });

  // Step 2: Ranking & Range Narrowing Preferences
  const [sortAlgo, setSortAlgo] = useState('merge');
  const [sortKey, setSortKey] = useState('distance');
  const [maxRadius, setMaxRadius] = useState(5.0);
  const [maxBudget, setMaxBudget] = useState(100);
  const [showBenchmark, setShowBenchmark] = useState(false);

  // Step 3 & 4: Hubs, Allocation & Bookings
  const [hubs, setHubs] = useState(INITIAL_FALLBACK_HUBS);
  const [selectedHubId, setSelectedHubId] = useState('hub-1');
  const [lastAllocatedSlotId, setLastAllocatedSlotId] = useState(null);
  const [allocationBanner, setAllocationBanner] = useState(null);
  const [bookings, setBookings] = useState([]);

  // Check MySQL Backend Health & Load Hubs on Startup
  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then(res => res.json())
      .then(data => {
        if (data.mysql) {
          setDbConnected(true);
          loadHubsFromMySQL();
        }
      })
      .catch(() => setDbConnected(false));
  }, []);

  async function loadHubsFromMySQL() {
    try {
      const res = await fetch(`${API_BASE}/hubs`);
      const data = await res.json();
      if (data.hubs && data.hubs.length > 0) setHubs(data.hubs);
    } catch {
      // Fallback to local state if MySQL API offline
    }
  }

  async function loadUserBookingsFromMySQL(userId) {
    try {
      const res = await fetch(`${API_BASE}/bookings/${userId}`);
      const data = await res.json();
      if (data.bookings) setBookings(data.bookings);
    } catch {
      // Ignore if offline
    }
  }

  // AUTH HANDLERS
  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    if (dbConnected) {
      try {
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail, password: loginPassword })
        });
        const data = await res.json();
        if (!res.ok) return setAuthError(data.error || 'Login failed');
        setUser(data.user);
        setPlateNumber(data.user.plate || 'KA-23-1923');
        await loadUserBookingsFromMySQL(data.user.id);
        setStep(1);
        return;
      } catch (err) {
        setAuthError(err.message);
      }
    }
    // Offline fallback
    setUser({ id: 1, name: 'Shreyas Hakare', email: loginEmail, plate: 'KA-23-1923' });
    setStep(1);
  }

  async function handleRegister(e) {
    e.preventDefault();
    setAuthError('');
    if (dbConnected) {
      try {
        const res = await fetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: regName,
            email: regEmail,
            phone: regPhone,
            defaultPlate: regPlate,
            password: regPassword
          })
        });
        const data = await res.json();
        if (!res.ok) return setAuthError(data.error || 'Registration failed');
        setUser(data.user);
        setPlateNumber(data.user.plate || 'KA-23-1923');
        setStep(1);
        return;
      } catch (err) {
        setAuthError(err.message);
      }
    }
    setUser({ id: Date.now(), name: regName || 'Shreyas Hakare', email: regEmail, plate: regPlate });
    setPlateNumber(regPlate || 'KA-23-1923');
    setStep(1);
  }

  function handleQuickDemoLogin() {
    const demoUser = { id: 1, name: 'Shreyas Hakare', email: 'shreyas.hakare@smartpark.io', plate: 'KA-23-1923' };
    setUser(demoUser);
    setPlateNumber('KA-23-1923');
    if (dbConnected) loadUserBookingsFromMySQL(1);
    setStep(1);
  }

  // LOCATION HANDLERS
  function handleLocationModeSwitch(mode) {
    setLocationMode(mode);
    if (mode === 'preset') {
      const loc = PRESET_LOCATIONS[presetKey];
      setUserCoords({ lat: loc.lat, lng: loc.lng, label: loc.name });
    } else if (mode === 'live') {
      detectLiveGPS();
    } else if (mode === 'custom') {
      setUserCoords({ lat: Number(customLat), lng: Number(customLng), label: customName || 'Custom Pin' });
    }
  }

  function detectLiveGPS() {
    if (!navigator.geolocation) {
      setGpsMessage('Geolocation is unsupported in this browser.');
      return;
    }
    setGpsMessage('Acquiring live device GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Live Device GPS'
        });
        setGpsMessage('Live coordinates locked successfully.');
      },
      () => {
        setGpsMessage('Location permission denied — using Vidya Nagar / BVB Hub coordinates.');
      }
    );
  }

  // TIME WINDOW & SLOT AVAILABILITY
  const timeWindow = useMemo(() => {
    const [hh, mm] = (parkTime || '10:30').split(':').map(Number);
    const startMin = hh * 60 + mm;
    const endMin = startMin + Number(duration || 2) * 60;
    return { date: parkDate, timeStr: parkTime, duration: Number(duration || 2), startMin, endMin };
  }, [parkDate, parkTime, duration]);

  function isSlotFree(slot, targetVehicle, win) {
    if (slot.vehicleType !== targetVehicle) return false;
    return !slot.bookings.some(b => {
      if (b.date !== 'ALWAYS' && b.date !== win.date) return false;
      return win.startMin < b.endMin && win.endMin > b.startMin;
    });
  }

  // ENRICHED, ORDERED & RADIUS-NARROWED PIPELINE
  const pipeline = useMemo(() => {
    const filtered = hubs.filter(h => {
      if (h.ratePerHour > maxBudget) return false;
      if (prefs.covered && !h.amenities.covered) return false;
      if (prefs.fastCharge && !h.amenities.fastCharge) return false;
      if (prefs.cctv && !h.amenities.cctv) return false;
      if (prefs.valet && !h.amenities.valet) return false;
      return true;
    });

    const enriched = filtered.map(h => {
      const distance = haversineKm(userCoords.lat, userCoords.lng, h.lat, h.lng);
      const matchingFreeSlots = h.slots.filter(s => isSlotFree(s, vehicleType, timeWindow));
      return {
        ...h,
        distance,
        availableCount: matchingFreeSlots.length,
        matchingFreeSlots
      };
    });

    let sortResult;
    if (sortAlgo === 'merge') sortResult = SpatialEngine.mergeSort(enriched, sortKey);
    else if (sortAlgo === 'quick') sortResult = SpatialEngine.quickSort(enriched, sortKey);
    else if (sortAlgo === 'bubble') sortResult = SpatialEngine.bubbleSort(enriched, sortKey);
    else sortResult = SpatialEngine.selectionSort(enriched, sortKey);

    const distanceSorted = SpatialEngine.mergeSort(enriched, 'distance').sorted;
    const rangeResult = SpatialEngine.findHubsWithinRadius(distanceSorted, maxRadius);
    const withinRadiusIds = new Set(rangeResult.matchedHubs.map(h => h.id));

    return { enriched, sortResult, distanceSorted, rangeResult, withinRadiusIds };
  }, [hubs, userCoords, vehicleType, timeWindow, sortAlgo, sortKey, maxRadius, maxBudget, prefs]);

  // BOOKING EXECUTION (AUTO OR MANUAL BAY CLICK)
  async function bookSlot(hubId, slotId, isAuto = false) {
    const hub = hubs.find(h => h.id === hubId);
    if (!hub) return;
    const cost = hub.ratePerHour * timeWindow.duration;

    let createdBooking;
    if (dbConnected) {
      const res = await fetch(`${API_BASE}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || 1,
          hubId,
          slotId,
          vehicleType: VEHICLE_LABELS[vehicleType],
          plate: plateNumber.toUpperCase(),
          date: timeWindow.date,
          timeStr: timeWindow.timeStr,
          duration: timeWindow.duration,
          startMin: timeWindow.startMin,
          endMin: timeWindow.endMin,
          cost
        })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Unable to book slot.');
        return;
      }
      createdBooking = { ...data, hubName: hub.name };
      await loadHubsFromMySQL();
    } else {
      const ticketId = 'SP-' + Math.floor(100000 + Math.random() * 900000);
      createdBooking = {
        ticketId,
        hubId,
        hubName: hub.name,
        slotId,
        vehicleType: VEHICLE_LABELS[vehicleType],
        plate: plateNumber.toUpperCase(),
        date: timeWindow.date,
        time: `${timeWindow.timeStr} (${timeWindow.duration}h)`,
        cost
      };
      setHubs(prev =>
        prev.map(h =>
          h.id !== hubId
            ? h
            : {
                ...h,
                slots: h.slots.map(s =>
                  s.slotId !== slotId
                    ? s
                    : { ...s, bookings: [...s.bookings, { date: timeWindow.date, startMin: timeWindow.startMin, endMin: timeWindow.endMin }] }
                )
              }
        )
      );
    }

    setBookings(prev => [createdBooking, ...prev]);
    setSelectedHubId(hubId);
    setLastAllocatedSlotId(slotId);
    const dist = haversineKm(userCoords.lat, userCoords.lng, hub.lat, hub.lng);
    setAllocationBanner({
      type: 'success',
      title: `${isAuto ? 'Auto-Allocated' : 'Reserved'}: Bay ${slotId} at ${hub.name} (${dist} km)`,
      detail: `Driver: ${user?.name} • ${VEHICLE_LABELS[vehicleType]} (${plateNumber.toUpperCase()}) • ${timeWindow.date} @ ${timeWindow.timeStr} (${timeWindow.duration}h) • Total: ₹${cost}`
    });
  }

  async function handleAutoAllocateAndProceed() {
    const primaryCandidates = pipeline.sortResult.sorted.filter(
      h => pipeline.withinRadiusIds.has(h.id) && h.availableCount > 0
    );

    if (primaryCandidates.length > 0) {
      const chosenHub = primaryCandidates[0];
      const chosenSlot = chosenHub.matchingFreeSlots[0];
      await bookSlot(chosenHub.id, chosenSlot.slotId, true);
    } else {
      const nearestHub = pipeline.distanceSorted[0];
      const fallbackAlternatives = pipeline.distanceSorted.filter(h => h.availableCount > 0);
      setLastAllocatedSlotId(null);

      if (fallbackAlternatives.length > 0) {
        const alt = fallbackAlternatives[0];
        setSelectedHubId(alt.id);
        setAllocationBanner({
          type: 'fallback',
          title: `Nearest Hub Unavailable for ${VEHICLE_LABELS[vehicleType]}`,
          detail: `${nearestHub ? `"${nearestHub.name}" (${nearestHub.distance} km) has 0 free bays.` : 'No bays inside radius.'} Nearest Suggested Alternative: ${alt.name} (${alt.distance} km away • ${alt.availableCount} free bays @ ₹${alt.ratePerHour}/hr).`
        });
      } else {
        setAllocationBanner({
          type: 'fallback',
          title: 'No Matching Parking Bays Available',
          detail: 'Try widening your search radius or increasing the maximum hourly budget in Step 2.'
        });
      }
    }
    setStep(3);
  }

  async function handleCancelBooking(ticketId) {
    if (dbConnected) {
      await fetch(`${API_BASE}/bookings/${ticketId}`, { method: 'DELETE' });
      await loadHubsFromMySQL();
    }
    setBookings(prev => prev.filter(b => b.ticketId !== ticketId));
  }

  const activeHub = hubs.find(h => h.id === selectedHubId) || pipeline.sortResult.sorted[0] || hubs[0];

  return (
    <div className="app-root">
      <div className="ambient-glow glow-1" />
      <div className="ambient-glow glow-2" />

      {/* TOP NAVIGATION BAR */}
      {step > 0 && (
        <header className="topbar">
          <div className="brand-cluster">
            <div className="logo-mark">P</div>
            <div>
              <div className="brand-name">SmartPark Pro</div>
              <div className="db-indicator">
                <span className={`status-dot ${dbConnected ? 'online' : 'local'}`} />
                {dbConnected ? 'MySQL Connected (smartpark_pro)' : 'Standalone Mode (Start backend for MySQL)'}
              </div>
            </div>
          </div>

          <nav className="stepper">
            {[
              { id: 1, label: 'Location & Vehicle' },
              { id: 2, label: 'Search Preferences' },
              { id: 3, label: 'Hubs & 2D Bay Map' },
              { id: 4, label: 'Digital Gate Pass' }
            ].map((s, idx) => (
              <React.Fragment key={s.id}>
                <button
                  className={`step-pill ${step === s.id ? 'active' : step > s.id ? 'done' : ''}`}
                  onClick={() => setStep(s.id)}
                >
                  <span className="step-num">{step > s.id ? '✓' : s.id}</span>
                  {s.label}
                </button>
                {idx < 3 && <span className="step-connector" />}
              </React.Fragment>
            ))}
          </nav>

          <div className="user-actions">
            <div className="driver-pill">👤 {user?.name} • <strong>{plateNumber}</strong></div>
            <button className="btn-outline" onClick={() => { setUser(null); setStep(0); }}>Logout</button>
          </div>
        </header>
      )}

      {/* =========================================================
          SCREEN 0: AUTHENTICATION (SIGN IN / CREATE ACCOUNT)
         ========================================================= */}
      {step === 0 && (
        <main className="stage-center">
          <div className="glass-card auth-card">
            <div className="auth-brand">
              <div className="logo-mark large">P</div>
              <div>
                <h1>SmartPark Pro</h1>
                <p>React.js + MySQL Intelligent Bay Allocation</p>
              </div>
            </div>

            <div className="db-banner-chip">
              <span className={`status-dot ${dbConnected ? 'online' : 'local'}`} />
              {dbConnected ? 'Connected to MySQL Database (localhost:5000)' : 'Local Preview Mode — Connect MySQL backend on port 5000'}
            </div>

            <div className="segmented-tabs">
              <button className={authTab === 'login' ? 'active' : ''} onClick={() => setAuthTab('login')}>Sign In</button>
              <button className={authTab === 'register' ? 'active' : ''} onClick={() => setAuthTab('register')}>Create Account</button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLogin}>
                <div className="field">
                  <label>Email Address</label>
                  <input type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Password</label>
                  <input type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required />
                </div>
                <button type="submit" className="btn-primary full">Sign In to Workspace →</button>
                <button type="button" className="btn-secondary full" style={{ marginTop: 10 }} onClick={handleQuickDemoLogin}>
                  ⚡ Quick Sign In as Shreyas Hakare
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister}>
                <div className="field">
                  <label>Full Name</label>
                  <input type="text" value={regName} onChange={e => setRegName(e.target.value)} placeholder="Shreyas Hakare" required />
                </div>
                <div className="field">
                  <label>Email Address</label>
                  <input type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="shreyas.hakare@example.com" required />
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label>Phone Number</label>
                    <input type="tel" value={regPhone} onChange={e => setRegPhone(e.target.value)} required />
                  </div>
                  <div className="field">
                    <label>Default Vehicle Plate</label>
                    <input type="text" value={regPlate} onChange={e => setRegPlate(e.target.value)} required />
                  </div>
                </div>
                <div className="field">
                  <label>Password</label>
                  <input type="password" value={regPassword} onChange={e => setRegPassword(e.target.value)} placeholder="Create password" required />
                </div>
                <button type="submit" className="btn-primary full">Create Account in MySQL →</button>
              </form>
            )}
            {authError && <p className="error-text">{authError}</p>}
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 1: LOCATION MODE & VEHICLE SCHEDULE
         ========================================================= */}
      {step === 1 && (
        <main className="stage-center">
          <div className="glass-card medium-card">
            <div className="card-header">
              <span className="eyebrow">STEP 1 OF 4</span>
              <h2>Where & What Are You Parking?</h2>
              <p>Choose between automatic Live GPS detection or pick/enter any destination manually.</p>
            </div>

            <div className="field">
              <label>Location Selection Mode</label>
              <div className="mode-grid">
                <button
                  type="button"
                  className={`mode-tile ${locationMode === 'preset' ? 'selected' : ''}`}
                  onClick={() => handleLocationModeSwitch('preset')}
                >
                  <span className="tile-icon">🏙️</span>
                  <div>
                    <strong>Choose Area / Hub</strong>
                    <small>Pick city landmark</small>
                  </div>
                </button>
                <button
                  type="button"
                  className={`mode-tile ${locationMode === 'live' ? 'selected' : ''}`}
                  onClick={() => handleLocationModeSwitch('live')}
                >
                  <span className="tile-icon">📍</span>
                  <div>
                    <strong>Use Live GPS</strong>
                    <small>Detect current location</small>
                  </div>
                </button>
                <button
                  type="button"
                  className={`mode-tile ${locationMode === 'custom' ? 'selected' : ''}`}
                  onClick={() => handleLocationModeSwitch('custom')}
                >
                  <span className="tile-icon">✏️</span>
                  <div>
                    <strong>Enter Address / Pin</strong>
                    <small>Type custom coordinates</small>
                  </div>
                </button>
              </div>
            </div>

            {locationMode === 'preset' && (
              <div className="field">
                <label>Select Destination Hub</label>
                <select
                  value={presetKey}
                  onChange={e => {
                    const key = e.target.value;
                    setPresetKey(key);
                    const loc = PRESET_LOCATIONS[key];
                    setUserCoords({ lat: loc.lat, lng: loc.lng, label: loc.name });
                  }}
                >
                  {Object.entries(PRESET_LOCATIONS).map(([k, v]) => (
                    <option key={k} value={k}>{v.name}</option>
                  ))}
                </select>
              </div>
            )}

            {locationMode === 'live' && (
              <div className="sub-surface">
                <div className="flex-between">
                  <strong>📡 Live Device GPS Sensor</strong>
                  <button type="button" className="btn-emerald-sm" onClick={detectLiveGPS}>🔄 Refresh GPS</button>
                </div>
                <p className="muted" style={{ marginTop: 6 }}>
                  {gpsMessage || 'Allow browser location permission to lock onto your current coordinates.'}
                </p>
              </div>
            )}

            {locationMode === 'custom' && (
              <div className="sub-surface">
                <div className="field">
                  <label>Custom Landmark / Address</label>
                  <input
                    type="text"
                    value={customName}
                    onChange={e => {
                      setCustomName(e.target.value);
                      setUserCoords({ lat: Number(customLat), lng: Number(customLng), label: e.target.value || 'Custom Pin' });
                    }}
                  />
                </div>
                <div className="grid-2">
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>Latitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={customLat}
                      onChange={e => {
                        setCustomLat(e.target.value);
                        setUserCoords({ lat: Number(e.target.value), lng: Number(customLng), label: customName });
                      }}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>Longitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={customLng}
                      onChange={e => {
                        setCustomLng(e.target.value);
                        setUserCoords({ lat: Number(customLat), lng: Number(e.target.value), label: customName });
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="active-pin-bar">
              <span>Active Coordinates:</span>
              <strong>{userCoords.label} ({userCoords.lat.toFixed(4)}° N, {userCoords.lng.toFixed(4)}° E)</strong>
            </div>

            <div className="grid-2" style={{ marginTop: 14 }}>
              <div className="field">
                <label>Vehicle Category</label>
                <select value={vehicleType} onChange={e => setVehicleType(e.target.value)}>
                  {Object.entries(VEHICLE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Registration Number</label>
                <input type="text" value={plateNumber} onChange={e => setPlateNumber(e.target.value)} />
              </div>
            </div>

            <div className="grid-3">
              <div className="field">
                <label>Parking Date</label>
                <input type="date" value={parkDate} onChange={e => setParkDate(e.target.value)} />
              </div>
              <div className="field">
                <label>Arrival Time</label>
                <input type="time" value={parkTime} onChange={e => setParkTime(e.target.value)} />
              </div>
              <div className="field">
                <label>Duration (Hrs)</label>
                <input type="number" min="1" max="24" value={duration} onChange={e => setDuration(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label>Facility Amenities</label>
              <div className="chip-wrap">
                {[
                  { key: 'covered', label: '🏢 Covered Roof' },
                  { key: 'fastCharge', label: '⚡ EV Fast Charger' },
                  { key: 'cctv', label: '📹 24/7 CCTV' },
                  { key: 'valet', label: '🔑 Valet Service' }
                ].map(item => (
                  <label key={item.key} className={`chip-toggle ${prefs[item.key] ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={prefs[item.key]}
                      onChange={e => setPrefs({ ...prefs, [item.key]: e.target.checked })}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="card-footer">
              <span className="muted">Next: Configure facility ranking & search radius</span>
              <button className="btn-primary" onClick={() => setStep(2)}>Next: Search Preferences →</button>
            </div>
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 2: SMART RANKING & SEARCH PREFERENCES
         ========================================================= */}
      {step === 2 && (
        <main className="stage-center">
          <div className="glass-card wide-card">
            <div className="card-header">
              <span className="eyebrow">STEP 2 OF 4</span>
              <h2>Smart Search & Ranking Preferences</h2>
              <p>Choose how nearby facilities are ordered and narrowed down within your preferred travel radius.</p>
            </div>

            <div className="split-layout">
              <div>
                <div className="field">
                  <label>1. Facility Ordering Strategy</label>
                  <select value={sortAlgo} onChange={e => setSortAlgo(e.target.value)}>
                    <option value="merge">Balanced Multi-Hub Split Ordering (Fast & Stable)</option>
                    <option value="quick">Rapid Pivot Partition Ordering (Instant Spot Rank)</option>
                    <option value="bubble">Stepwise Neighbor Comparison (Pairwise Check)</option>
                    <option value="selection">Direct Best-Pick Extraction (Top-Choice Scan)</option>
                  </select>
                </div>

                <div className="field">
                  <label>2. Primary Ranking Priority</label>
                  <select value={sortKey} onChange={e => setSortKey(e.target.value)}>
                    <option value="distance">Shortest Travel Distance (km)</option>
                    <option value="price">Lowest Hourly Tariff (₹/hr)</option>
                    <option value="available">Highest Free Bay Availability</option>
                    <option value="rating">Top Driver Rating (★)</option>
                  </select>
                </div>

                <div className="field">
                  <label>3. Halving-Range Search Radius: <strong className="accent-blue">{maxRadius.toFixed(1)} km</strong></label>
                  <input type="range" min="0.5" max="20" step="0.5" value={maxRadius} onChange={e => setMaxRadius(Number(e.target.value))} />
                </div>

                <div className="field">
                  <label>4. Maximum Hourly Budget: <strong className="accent-emerald">₹{maxBudget}/hr</strong></label>
                  <input type="range" min="20" max="100" step="5" value={maxBudget} onChange={e => setMaxBudget(Number(e.target.value))} />
                </div>

                <button className="btn-ghost full" onClick={() => setShowBenchmark(true)}>
                  📊 Compare Ordering Efficiency Side-by-Side
                </button>
              </div>

              <div className="inspector-panel">
                <div className="flex-between" style={{ marginBottom: 12 }}>
                  <h3>Live Search & Ranking Execution</h3>
                  <span className="tag-purple">{SpatialEngine.getStrategyBadge(sortAlgo)}</span>
                </div>

                <div className="stat-grid">
                  <div className="stat-tile">
                    <span>Active Strategy</span>
                    <strong>{SpatialEngine.getShortCode(sortAlgo)}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Pair Checks</span>
                    <strong>{pipeline.sortResult.comparisons}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Position Updates</span>
                    <strong>{pipeline.sortResult.swaps}</strong>
                  </div>
                  <div className="stat-tile">
                    <span>Response Time</span>
                    <strong>{pipeline.sortResult.timeMs} ms</strong>
                  </div>
                </div>

                <div className="trace-panel">
                  <h4>Facility Ordering Progression</h4>
                  <pre>{pipeline.sortResult.trace}</pre>
                </div>

                <div className="trace-panel" style={{ marginBottom: 0 }}>
                  <h4>Midpoint Boundary Narrowing (Radius Filter)</h4>
                  <pre>
                    {`Radius Limit: <= ${maxRadius.toFixed(1)} km\n${pipeline.rangeResult.trace}\nMatched: ${pipeline.rangeResult.matchedHubs.length} hub(s) inside travel radius.`}
                  </pre>
                </div>
              </div>
            </div>

            <div className="card-footer">
              <button className="btn-secondary" onClick={() => setStep(1)}>← Back to Location</button>
              <button className="btn-primary" onClick={handleAutoAllocateAndProceed}>
                🔍 Find & Auto-Allocate Parking →
              </button>
            </div>
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 3: RANKED FACILITIES & 2D INTERACTIVE BAY MAP
         ========================================================= */}
      {step === 3 && (
        <main className="stage-center">
          <div className="glass-card wide-card">
            <div className="card-header">
              <div className="flex-between">
                <span className="eyebrow">STEP 3 OF 4</span>
                <span className="count-pill">{pipeline.sortResult.sorted.length} facilities ranked</span>
              </div>
              <h2>Allocation Result & 2D Parking Bay Layout</h2>
              <p>Review your allocated slot (or nearest suggested alternative) and click any green bay to switch.</p>
            </div>

            {allocationBanner && (
              <div className={`alert-banner ${allocationBanner.type}`}>
                <strong>{allocationBanner.type === 'success' ? '✅' : '⚠️'} {allocationBanner.title}</strong>
                <p>{allocationBanner.detail}</p>
              </div>
            )}

            <div className="split-layout" style={{ marginTop: 16 }}>
              <div>
                <h3 style={{ marginBottom: 10 }}>Ranked Parking Facilities</h3>
                <div className="hub-scroll">
                  {pipeline.sortResult.sorted.map(hub => {
                    const inRadius = pipeline.withinRadiusIds.has(hub.id);
                    return (
                      <div
                        key={hub.id}
                        className={`hub-tile ${inRadius ? 'in-radius' : 'out-radius'} ${hub.id === activeHub?.id ? 'selected' : ''}`}
                        onClick={() => setSelectedHubId(hub.id)}
                      >
                        <div className="flex-between">
                          <strong>{hub.name} <span className="star">★ {hub.rating}</span></strong>
                          <span className="rate-chip">₹{hub.ratePerHour}/hr</span>
                        </div>
                        <div className="hub-sub">
                          <span>📍 {hub.distance} km {inRadius ? '(In Radius)' : '(Outside Radius)'}</span>
                          <span>🅿️ <b>{hub.availableCount}</b> free for {VEHICLE_LABELS[vehicleType]}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bay-container">
                <div className="flex-between" style={{ marginBottom: 8 }}>
                  <div>
                    <h3>2D Bay Layout — {activeHub?.name}</h3>
                    <span className="muted">Rate: ₹{activeHub?.ratePerHour}/hr • Click any green bay to reserve</span>
                  </div>
                </div>

                <div className="legend-row">
                  <span><i className="dot free" /> Free</span>
                  <span><i className="dot mismatch" /> Other Vehicle</span>
                  <span><i className="dot occupied" /> Booked</span>
                  <span><i className="dot allocated" /> Your Slot</span>
                </div>

                <div className="driveway-strip">⬇️ ENTRY GATE • ANPR CAMERA • DRIVEWAY LANE ⬇️</div>

                <div className="bay-matrix">
                  {activeHub?.slots.map(slot => {
                    const matchesVehicle = slot.vehicleType === vehicleType;
                    const free = isSlotFree(slot, slot.vehicleType, timeWindow);
                    const isMine = slot.slotId === lastAllocatedSlotId;
                    let cls = 'occupied';
                    if (isMine) cls = 'allocated';
                    else if (free && matchesVehicle) cls = 'free';
                    else if (free && !matchesVehicle) cls = 'mismatch';

                    return (
                      <div
                        key={slot.slotId}
                        className={`bay-cell ${cls}`}
                        onClick={() => cls === 'free' && bookSlot(activeHub.id, slot.slotId, false)}
                      >
                        <div className="bay-code">{slot.slotId}</div>
                        <div className="bay-type">{slot.vehicleType.replace('_', ' ')}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="card-footer">
              <button className="btn-secondary" onClick={() => setStep(2)}>← Back to Preferences</button>
              <button className="btn-primary" onClick={() => setStep(4)}>View Digital Gate Pass →</button>
            </div>
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 4: DIGITAL GATE PASS & MYSQL RESERVATIONS
         ========================================================= */}
      {step === 4 && (
        <main className="stage-center">
          <div className="glass-card medium-card">
            <div className="card-header">
              <span className="eyebrow">STEP 4 OF 4</span>
              <h2>Digital Gate Pass & Active Reservations</h2>
              <p>Saved directly to your {dbConnected ? 'MySQL database' : 'session'} — scan this token at the ANPR entry barrier.</p>
            </div>

            {bookings.length > 0 ? (
              <div className="ticket-hero">
                <div className="flex-between">
                  <strong>🎟️ ANPR DIGITAL GATE PASS • {bookings[0].ticketId}</strong>
                  <span className="confirmed-tag">CONFIRMED</span>
                </div>
                <div className="ticket-grid">
                  <div><span className="muted">Driver & Facility</span><strong>{user?.name} • {bookings[0].hubName}</strong></div>
                  <div><span className="muted">Assigned Bay</span><strong className="bay-highlight">{bookings[0].slotId}</strong></div>
                  <div><span className="muted">Vehicle & Plate</span><strong>{bookings[0].vehicleType} ({bookings[0].plate})</strong></div>
                  <div><span className="muted">Schedule & Total</span><strong>{bookings[0].date} @ {bookings[0].time} • ₹{bookings[0].cost}</strong></div>
                </div>
                <div className="barcode-box">
                  <div className="bars">||||| || |||| ||| ||||| || |||</div>
                  <div className="bar-label">GATE TOKEN: {bookings[0].ticketId}-{bookings[0].slotId}</div>
                </div>
              </div>
            ) : (
              <div className="sub-surface">No active reservations yet. Return to Step 3 to allocate a bay.</div>
            )}

            <h3 style={{ margin: '18px 0 10px' }}>Reservation History ({bookings.length})</h3>
            <div className="history-list">
              {bookings.map(b => (
                <div key={b.ticketId} className="history-row">
                  <div>
                    <strong>{b.hubName} — Bay {b.slotId}</strong> ({b.ticketId})
                    <div className="muted">{b.vehicleType} • {b.plate} • {b.date} @ {b.time} • ₹{b.cost}</div>
                  </div>
                  <button className="btn-danger-sm" onClick={() => handleCancelBooking(b.ticketId)}>✕ Cancel</button>
                </div>
              ))}
            </div>

            <div className="card-footer">
              <button className="btn-secondary" onClick={() => setStep(3)}>← Back to 2D Bay Map</button>
              <button className="btn-primary" onClick={() => setStep(1)}>+ Book Another Vehicle</button>
            </div>
          </div>
        </main>
      )}

      {/* BENCHMARK MODAL */}
      {showBenchmark && (
        <div className="modal-overlay" onClick={() => setShowBenchmark(false)}>
          <div className="glass-card modal-box" onClick={e => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h2>📊 Ordering Strategy Efficiency Comparison</h2>
              <button className="btn-outline" onClick={() => setShowBenchmark(false)}>✕</button>
            </div>
            <table className="bench-table">
              <thead>
                <tr>
                  <th>Ordering Strategy</th>
                  <th>Behavior</th>
                  <th>Pair Checks</th>
                  <th>Updates</th>
                  <th>Runtime</th>
                </tr>
              </thead>
              <tbody>
                {[
                  SpatialEngine.mergeSort(pipeline.enriched, sortKey),
                  SpatialEngine.quickSort(pipeline.enriched, sortKey),
                  SpatialEngine.bubbleSort(pipeline.enriched, sortKey),
                  SpatialEngine.selectionSort(pipeline.enriched, sortKey)
                ].map(r => (
                  <tr key={r.name}>
                    <td><strong>{r.name}</strong></td>
                    <td><code>{r.scaling}</code></td>
                    <td>{r.comparisons}</td>
                    <td>{r.swaps}</td>
                    <td>{r.timeMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
