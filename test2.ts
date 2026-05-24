import { calculateCharge } from './src/lib/calculator';
import { Rates } from './src/types';

const DEFAULT_RATES: Rates = {
  brackets: [
    { label: "0 – 1 hr", member: 7.50, public: 15.00 },
    { label: "1 – 2 hrs", member: 15.00, public: 30.00 },
    { label: "2 – 3 hrs", member: 22.50, public: 45.00 },
    { label: "3 – 4 hrs", member: 33.00, public: 60.00 },
    { label: "4 – 5 hrs", member: 43.50, public: 75.00 },
    { label: "5+ hrs (daily cap)", member: 54.00, public: 75.00 },
  ],
  afterHours: { member: 9.00, public: 15.00 }
};

const res1 = calculateCharge(DEFAULT_RATES, 'daily', '2026-05-01', '17:45', '2026-05-07', '19:45', 'member');
console.log("Daily:", JSON.stringify(res1, null, 2));

const res2 = calculateCharge(DEFAULT_RATES, 'hourly', '2026-05-01', '17:45', '2026-05-07', '19:45', 'member');
console.log("Hourly:", JSON.stringify(res2, null, 2));
