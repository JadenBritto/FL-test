/* ───────────────────────────────
   Deterministic dummy data for
   Federated Sentiment Analysis UI
   ─────────────────────────────── */

// Seeded "random" for deterministic results
function seeded(seed) {
  return () => {
    seed = (seed * 16807 + 11) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// ── Client Organizations ──
export const CLIENT_ORGS = [
  { id: 1, name: "St. Mary's Hospital",      city: 'New York',  color: '#3b82f6', icon: '🏥', lat: 40.7, lng: -74.0 },
  { id: 2, name: 'Pacific Health Systems',   city: 'Los Angeles', color: '#10b981', icon: '🏥', lat: 34.0, lng: -118.2 },
  { id: 3, name: 'Midwest Medical Center',   city: 'Chicago',   color: '#f59e0b', icon: '🏥', lat: 41.8, lng: -87.6 },
  { id: 4, name: 'Boston Research Institute', city: 'Boston',    color: '#8b5cf6', icon: '🔬', lat: 42.3, lng: -71.0 },
  { id: 5, name: 'Seattle Analytics Lab',    city: 'Seattle',   color: '#06b6d4', icon: '🧪', lat: 47.6, lng: -122.3 },
];

// ── Generate accuracy curve (logarithmic growth) ──
function generateAccuracyCurve(seed, startAcc, endAcc, totalRounds) {
  const rng = seeded(seed);
  const data = [];
  for (let i = 0; i < totalRounds; i++) {
    const t = i / (totalRounds - 1);
    const base = startAcc + (endAcc - startAcc) * (1 - Math.exp(-3.5 * t));
    const noise = (rng() - 0.5) * 2.0;
    data.push(parseFloat(Math.min(endAcc + 0.5, Math.max(startAcc - 2, base + noise)).toFixed(1)));
  }
  return data;
}

function generateLossCurve(seed, totalRounds) {
  const rng = seeded(seed);
  return Array.from({ length: totalRounds }, (_, i) => {
    const t = i / (totalRounds - 1);
    const base = 2.4 * Math.exp(-3.0 * t) + 0.12;
    const noise = (rng() - 0.5) * 0.08;
    return parseFloat(Math.max(0.05, base + noise).toFixed(3));
  });
}

const TOTAL_ROUNDS = 50;
const ROUND_LABELS = Array.from({ length: TOTAL_ROUNDS }, (_, i) => `Round ${i + 1}`);

// ── Global Model Metrics ──
export const globalMetrics = {
  totalClients: 5,
  activeClients: 4,
  globalAccuracy: 94.2,
  totalRounds: TOTAL_ROUNDS,
  totalDataPoints: 68820,
  avgTrainingTime: '2.4 min',
  modelVersion: 'v3.7.2',
  lastUpdated: '2026-02-21T14:32:00Z',
};

// ── Global Accuracy / Loss Curves ──
export const globalAccuracyData = generateAccuracyCurve(42, 58.3, 94.2, TOTAL_ROUNDS);
export const globalLossData = generateLossCurve(42, TOTAL_ROUNDS);
export const roundLabels = ROUND_LABELS;

// ── Per-Client Data ──
export const clientData = {
  1: {
    ...CLIENT_ORGS[0],
    dataSize: 15420,
    localRounds: 47,
    accuracy: 92.8,
    loss: 0.18,
    status: 'active',
    lastActive: '2 min ago',
    sentimentBreakdown: { positive: 42, neutral: 31, negative: 27 },
    accuracyCurve: generateAccuracyCurve(101, 56.1, 92.8, TOTAL_ROUNDS),
    lossCurve: generateLossCurve(101, TOTAL_ROUNDS),
    trainingHistory: [
      { id: 1, date: '2026-02-21 14:28', epochs: 10, accuracy: 92.8, loss: 0.181, duration: '2m 14s', status: 'completed' },
      { id: 2, date: '2026-02-21 11:05', epochs: 10, accuracy: 91.4, loss: 0.203, duration: '2m 08s', status: 'completed' },
      { id: 3, date: '2026-02-20 16:42', epochs: 10, accuracy: 90.1, loss: 0.228, duration: '2m 31s', status: 'completed' },
      { id: 4, date: '2026-02-20 09:18', epochs: 8, accuracy: 88.7, loss: 0.261, duration: '1m 52s', status: 'completed' },
      { id: 5, date: '2026-02-19 15:30', epochs: 10, accuracy: 86.2, loss: 0.312, duration: '2m 19s', status: 'completed' },
    ],
  },
  2: {
    ...CLIENT_ORGS[1],
    dataSize: 12300,
    localRounds: 45,
    accuracy: 91.5,
    loss: 0.21,
    status: 'active',
    lastActive: '8 min ago',
    sentimentBreakdown: { positive: 38, neutral: 35, negative: 27 },
    accuracyCurve: generateAccuracyCurve(202, 57.8, 91.5, TOTAL_ROUNDS),
    lossCurve: generateLossCurve(202, TOTAL_ROUNDS),
    trainingHistory: [
      { id: 1, date: '2026-02-21 14:15', epochs: 10, accuracy: 91.5, loss: 0.210, duration: '1m 58s', status: 'completed' },
      { id: 2, date: '2026-02-21 10:30', epochs: 10, accuracy: 90.2, loss: 0.237, duration: '2m 02s', status: 'completed' },
      { id: 3, date: '2026-02-20 14:20', epochs: 8, accuracy: 88.9, loss: 0.259, duration: '1m 41s', status: 'completed' },
      { id: 4, date: '2026-02-19 17:55', epochs: 10, accuracy: 87.1, loss: 0.294, duration: '2m 10s', status: 'completed' },
      { id: 5, date: '2026-02-19 11:08', epochs: 10, accuracy: 84.6, loss: 0.341, duration: '2m 25s', status: 'completed' },
    ],
  },
  3: {
    ...CLIENT_ORGS[2],
    dataSize: 8900,
    localRounds: 42,
    accuracy: 89.3,
    loss: 0.27,
    status: 'idle',
    lastActive: '1 hour ago',
    sentimentBreakdown: { positive: 35, neutral: 33, negative: 32 },
    accuracyCurve: generateAccuracyCurve(303, 55.4, 89.3, TOTAL_ROUNDS),
    lossCurve: generateLossCurve(303, TOTAL_ROUNDS),
    trainingHistory: [
      { id: 1, date: '2026-02-21 13:10', epochs: 10, accuracy: 89.3, loss: 0.270, duration: '1m 32s', status: 'completed' },
      { id: 2, date: '2026-02-20 16:45', epochs: 10, accuracy: 87.8, loss: 0.298, duration: '1m 28s', status: 'completed' },
      { id: 3, date: '2026-02-20 10:22', epochs: 8, accuracy: 86.0, loss: 0.331, duration: '1m 15s', status: 'completed' },
      { id: 4, date: '2026-02-19 14:50', epochs: 10, accuracy: 83.4, loss: 0.382, duration: '1m 38s', status: 'completed' },
      { id: 5, date: '2026-02-18 11:30', epochs: 10, accuracy: 80.1, loss: 0.428, duration: '1m 44s', status: 'completed' },
    ],
  },
  4: {
    ...CLIENT_ORGS[3],
    dataSize: 21000,
    localRounds: 47,
    accuracy: 93.7,
    loss: 0.15,
    status: 'active',
    lastActive: 'Just now',
    sentimentBreakdown: { positive: 45, neutral: 30, negative: 25 },
    accuracyCurve: generateAccuracyCurve(404, 59.2, 93.7, TOTAL_ROUNDS),
    lossCurve: generateLossCurve(404, TOTAL_ROUNDS),
    trainingHistory: [
      { id: 1, date: '2026-02-21 14:30', epochs: 10, accuracy: 93.7, loss: 0.152, duration: '3m 05s', status: 'completed' },
      { id: 2, date: '2026-02-21 11:42', epochs: 10, accuracy: 92.9, loss: 0.171, duration: '3m 12s', status: 'completed' },
      { id: 3, date: '2026-02-20 17:18', epochs: 10, accuracy: 91.8, loss: 0.195, duration: '2m 58s', status: 'completed' },
      { id: 4, date: '2026-02-20 10:05', epochs: 8, accuracy: 90.4, loss: 0.220, duration: '2m 34s', status: 'completed' },
      { id: 5, date: '2026-02-19 16:22', epochs: 10, accuracy: 88.6, loss: 0.261, duration: '3m 08s', status: 'completed' },
    ],
  },
  5: {
    ...CLIENT_ORGS[4],
    dataSize: 11200,
    localRounds: 44,
    accuracy: 90.9,
    loss: 0.23,
    status: 'training',
    lastActive: 'Training now',
    sentimentBreakdown: { positive: 40, neutral: 34, negative: 26 },
    accuracyCurve: generateAccuracyCurve(505, 54.9, 90.9, TOTAL_ROUNDS),
    lossCurve: generateLossCurve(505, TOTAL_ROUNDS),
    trainingHistory: [
      { id: 1, date: '2026-02-21 14:32', epochs: 10, accuracy: 90.9, loss: 0.230, duration: '1m 48s', status: 'in-progress' },
      { id: 2, date: '2026-02-21 10:15', epochs: 10, accuracy: 89.5, loss: 0.258, duration: '1m 52s', status: 'completed' },
      { id: 3, date: '2026-02-20 15:38', epochs: 10, accuracy: 88.0, loss: 0.287, duration: '1m 45s', status: 'completed' },
      { id: 4, date: '2026-02-19 16:10', epochs: 8, accuracy: 85.8, loss: 0.330, duration: '1m 29s', status: 'completed' },
      { id: 5, date: '2026-02-19 09:42', epochs: 10, accuracy: 82.7, loss: 0.389, duration: '1m 55s', status: 'completed' },
    ],
  },
};

// ── Admin: Training History (all clients merged, sorted by date) ──
export const allTrainingHistory = Object.values(clientData)
  .flatMap((c) =>
    c.trainingHistory.map((h) => ({
      ...h,
      clientName: c.name,
      clientCity: c.city,
      clientColor: c.color,
    }))
  )
  .sort((a, b) => new Date(b.date) - new Date(a.date));

// ── Admin: Client comparison bar chart data ──
export const clientComparisonData = {
  labels: CLIENT_ORGS.map((c) => c.name.split(' ').slice(0, 2).join(' ')),
  accuracy: CLIENT_ORGS.map((c) => clientData[c.id].accuracy),
  dataSize: CLIENT_ORGS.map((c) => clientData[c.id].dataSize),
  rounds: CLIENT_ORGS.map((c) => clientData[c.id].localRounds),
  colors: CLIENT_ORGS.map((c) => c.color),
};

// ── Sentiment Distribution (aggregate) ──
export const sentimentDistribution = {
  positive: 40,
  neutral: 33,
  negative: 27,
};

// ── Feature importance (for display) ──
export const topFeatures = [
  { term: 'excellent', weight: 0.91, sentiment: 'positive' },
  { term: 'terrible', weight: 0.88, sentiment: 'negative' },
  { term: 'recommend', weight: 0.85, sentiment: 'positive' },
  { term: 'worst', weight: 0.83, sentiment: 'negative' },
  { term: 'love', weight: 0.81, sentiment: 'positive' },
  { term: 'disappointing', weight: 0.79, sentiment: 'negative' },
  { term: 'amazing', weight: 0.77, sentiment: 'positive' },
  { term: 'average', weight: 0.42, sentiment: 'neutral' },
];

// ── Recent Activity Feed (for admin) ──
export const recentActivity = [
  { id: 1, type: 'training',  client: "St. Mary's Hospital",      message: 'Completed round 47 — accuracy 92.8%', time: '2 min ago', icon: '🎯' },
  { id: 2, type: 'join',      client: 'Seattle Analytics Lab',    message: 'Started local training round 44',      time: '5 min ago', icon: '🚀' },
  { id: 3, type: 'training',  client: 'Boston Research Institute',message: 'Completed round 47 — accuracy 93.7%', time: '8 min ago', icon: '🎯' },
  { id: 4, type: 'aggregate', client: 'Global',                   message: 'Model aggregation complete — v3.7.2',  time: '12 min ago', icon: '🔄' },
  { id: 5, type: 'training',  client: 'Pacific Health Systems',   message: 'Completed round 45 — accuracy 91.5%', time: '18 min ago', icon: '🎯' },
  { id: 6, type: 'upload',    client: 'Midwest Medical Center',   message: 'Uploaded 890 new samples',             time: '1 hour ago', icon: '📤' },
  { id: 7, type: 'training',  client: 'Midwest Medical Center',   message: 'Completed round 42 — accuracy 89.3%', time: '1.5 hours ago', icon: '🎯' },
  { id: 8, type: 'aggregate', client: 'Global',                   message: 'Model aggregation complete — v3.7.1',  time: '2 hours ago', icon: '🔄' },
];
