export const PRESET_LOCATIONS = {
  hubballi_central: { name: 'Vidya Nagar / BVB Hub', lat: 15.3647, lng: 75.1240 },
  urban_oasis: { name: 'Urban Oasis Mall', lat: 15.3524, lng: 75.1118 },
  railway_station: { name: 'Hubballi Junction Station', lat: 15.3458, lng: 75.1432 },
  airport_road: { name: 'Hubballi Airport Terminal', lat: 15.3617, lng: 75.0849 },
  unakal_lake: { name: 'Unakal Lake & IT Park', lat: 15.3792, lng: 75.1165 },
  dharwad_cbd: { name: 'Dharwad Jubilee Circle', lat: 15.4589, lng: 75.0078 }
};

export const VEHICLE_LABELS = {
  two_wheeler: 'Two-Wheeler',
  sedan: 'Hatchback / Sedan',
  suv: 'SUV / Crossover',
  ev: 'Electric Vehicle (EV)',
  commercial: 'Commercial / Van',
  accessible: 'Accessible / Priority'
};

function makeSlots(prefix, count, types, occupied) {
  return Array.from({ length: count }, (_, idx) => ({
    slotId: `${prefix}-${String(idx + 1).padStart(2, '0')}`,
    vehicleType: types[idx % types.length],
    bookings: idx < occupied ? [{ date: 'ALWAYS', startMin: 0, endMin: 1440 }] : []
  }));
}

export const INITIAL_FALLBACK_HUBS = [
  {
    id: 'hub-1',
    name: 'BVB Campus Smart Deck',
    shortName: 'BVB Deck',
    lat: 15.3661,
    lng: 75.1225,
    ratePerHour: 30,
    rating: 4.8,
    amenities: { covered: true, fastCharge: true, cctv: true, valet: false },
    slots: makeSlots('A', 12, ['two_wheeler', 'sedan', 'ev', 'accessible'], 3)
  },
  {
    id: 'hub-2',
    name: 'Vidya Nagar Plaza Basement',
    shortName: 'VN Plaza',
    lat: 15.3620,
    lng: 75.1268,
    ratePerHour: 40,
    rating: 4.5,
    amenities: { covered: true, fastCharge: false, cctv: true, valet: true },
    slots: makeSlots('B', 12, ['sedan', 'suv', 'ev'], 11)
  },
  {
    id: 'hub-3',
    name: 'Urban Oasis Multi-Level Parking',
    shortName: 'Urban Oasis',
    lat: 15.3524,
    lng: 75.1118,
    ratePerHour: 50,
    rating: 4.9,
    amenities: { covered: true, fastCharge: true, cctv: true, valet: true },
    slots: makeSlots('C', 16, ['two_wheeler', 'sedan', 'suv', 'ev', 'commercial', 'accessible'], 5)
  },
  {
    id: 'hub-4',
    name: 'Unakal Lakefront Park & Ride',
    shortName: 'Unakal Hub',
    lat: 15.3792,
    lng: 75.1165,
    ratePerHour: 20,
    rating: 4.3,
    amenities: { covered: false, fastCharge: false, cctv: true, valet: false },
    slots: makeSlots('D', 12, ['two_wheeler', 'sedan', 'suv', 'commercial'], 2)
  },
  {
    id: 'hub-5',
    name: 'Hubballi Central Station Lot',
    shortName: 'Central Stn',
    lat: 15.3458,
    lng: 75.1432,
    ratePerHour: 35,
    rating: 4.4,
    amenities: { covered: true, fastCharge: false, cctv: true, valet: false },
    slots: makeSlots('E', 14, ['two_wheeler', 'sedan', 'suv', 'commercial', 'accessible'], 6)
  },
  {
    id: 'hub-6',
    name: 'Gokul Airport Express Lot',
    shortName: 'Airport Lot',
    lat: 15.3617,
    lng: 75.0849,
    ratePerHour: 60,
    rating: 4.7,
    amenities: { covered: true, fastCharge: true, cctv: true, valet: true },
    slots: makeSlots('F', 12, ['sedan', 'suv', 'ev', 'commercial'], 4)
  }
];
