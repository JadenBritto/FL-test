import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  FiUsers,
  FiTarget,
  FiRotateCw,
  FiDatabase,
  FiActivity,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiWifi,
  FiWifiOff,
} from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import Sidebar from '../components/Sidebar';
import MetricCard from '../components/MetricCard';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  checkBackend,
  fetchGlobalMetrics,
  fetchAccuracyCurve,
  fetchClientComparison,
  fetchAllClients,
  fetchTrainingHistory,
  fetchDetectionSummary,
  fetchActivityFeed,
  fetchPrivacyReport,
  runSimulation,
  connectWebSocket,
} from '../services/api';

/* ── Empty defaults (no dummy data) ── */
const EMPTY_METRICS = {
  totalClients: 0,
  activeClients: 0,
  globalAccuracy: 0,
  totalRounds: 0,
  totalDataPoints: 0,
  avgTrainingTime: '—',
  modelVersion: 'v0.0',
  lastUpdated: null,
};

export default function AdminDashboard() {
  const { isDark } = useTheme();
  const [backendLive, setBackendLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  // Data state — empty defaults, populated purely from API
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [accLabels, setAccLabels] = useState([]);
  const [accData, setAccData] = useState([]);
  const [lossData, setLossData] = useState([]);
  const [comparison, setComparison] = useState({ labels: [], accuracy: [], dataSize: [], rounds: [], colors: [] });
  const [clients, setClients] = useState([]);
  const [history, setHistory] = useState([]);
  const [activity, setActivity] = useState([]);
  const [detection, setDetection] = useState(null);
  const [privacy, setPrivacy] = useState(null);
  const [liveRound, setLiveRound] = useState(0);

  /* ── Fetch data from backend ── */
  const loadData = useCallback(async () => {
    const health = await checkBackend();
    const live = !!health;
    setBackendLive(live);
    if (!live) { setLoading(false); return; }
    try {
      const [m, curve, comp, cls, hist, det, act, priv] = await Promise.all([
        fetchGlobalMetrics(),
        fetchAccuracyCurve(),
        fetchClientComparison(),
        fetchAllClients(),
        fetchTrainingHistory(),
        fetchDetectionSummary(),
        fetchActivityFeed(),
        fetchPrivacyReport(),
      ]);
      setMetrics({
        totalClients: m.total_clients,
        activeClients: m.active_clients,
        globalAccuracy: m.global_accuracy,
        totalRounds: m.total_rounds,
        totalDataPoints: m.total_data_points,
        avgTrainingTime: m.avg_training_time,
        modelVersion: m.model_version,
        lastUpdated: m.last_updated,
      });
      if (curve?.labels?.length) {
        setAccLabels(curve.labels);
        setAccData(curve.accuracy);
        setLossData(curve.loss);
        setLiveRound(curve.labels.length);
      }
      if (comp?.labels?.length) setComparison(comp);
      if (cls?.length) setClients(cls);
      if (hist?.length) setHistory(hist.map((r) => ({
        id: r.id, date: r.date, epochs: r.epochs, accuracy: r.accuracy,
        loss: r.loss, duration: r.duration, status: r.status,
        clientName: r.client_name, clientColor: r.client_color,
      })));
      setDetection(det);
      if (act?.length) setActivity(act);
      setPrivacy(priv);
    } catch (e) {
      console.warn('Admin data fetch error:', e);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // WebSocket for live updates
  useEffect(() => {
    if (!backendLive) return;
    const cleanup = connectWebSocket((msg) => {
      if (msg.type === 'aggregation') loadData();
    });
    return cleanup;
  }, [backendLive, loadData]);

  // Auto-refresh every 10s
  useEffect(() => {
    const timer = setInterval(() => {
      if (backendLive) loadData();
    }, 10000);
    return () => clearInterval(timer);
  }, [backendLive, loadData]);

  const gridColor = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(148,163,184,0.15)';
  const textColor = isDark ? '#94a3b8' : '#64748b';

  // ── Accuracy curve chart config ──
  const accuracyChartData = useMemo(
    () => ({
      labels: accLabels.slice(0, liveRound),
      datasets: [
        {
          label: 'Global Accuracy (%)',
          data: accData.slice(0, liveRound),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139, 92, 246, 0.08)',
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 6,
          pointHoverBackgroundColor: '#8b5cf6',
          borderWidth: 2.5,
        },
        {
          label: 'Loss',
          data: lossData.slice(0, liveRound).map((v) => (v ?? 0) * 40),
          borderColor: '#ec4899',
          backgroundColor: 'rgba(236, 72, 153, 0.05)',
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 5,
          borderWidth: 2,
          borderDash: [6, 3],
          yAxisID: 'y1',
        },
      ],
    }),
    [accLabels, accData, lossData, liveRound]
  );

  const accuracyChartOptions = {
    plugins: {
      legend: { display: true, labels: { color: textColor, usePointStyle: true, padding: 20 } },
      tooltip: {
        backgroundColor: isDark ? '#1e293b' : '#ffffff',
        titleColor: isDark ? '#f1f5f9' : '#0f172a',
        bodyColor: textColor,
        borderColor: isDark ? '#334155' : '#e2e8f0',
        borderWidth: 1,
        cornerRadius: 12,
        padding: 12,
      },
    },
    scales: {
      x: { grid: { color: gridColor }, ticks: { color: textColor, maxTicksLimit: 10 } },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor, callback: (v) => v + '%' },
        min: 0,
        max: 100,
      },
      y1: {
        position: 'right',
        grid: { display: false },
        ticks: { color: '#ec4899', callback: (v) => (v / 40).toFixed(2) },
        min: 0,
        max: 100,
      },
    },
    interaction: { intersect: false, mode: 'index' },
  };

  // ── Client comparison bar chart ──
  const comparisonChartData = useMemo(
    () => ({
      labels: comparison.labels,
      datasets: [
        {
          label: 'Accuracy (%)',
          data: comparison.accuracy,
          backgroundColor: (comparison.colors || []).map((c) => c + 'cc'),
          borderColor: comparison.colors || [],
          borderWidth: 2,
          borderRadius: 8,
          barPercentage: 0.6,
        },
      ],
    }),
    [comparison]
  );

  const comparisonChartOptions = {
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: isDark ? '#1e293b' : '#ffffff',
        titleColor: isDark ? '#f1f5f9' : '#0f172a',
        bodyColor: textColor,
        borderColor: isDark ? '#334155' : '#e2e8f0',
        borderWidth: 1,
        cornerRadius: 12,
        padding: 12,
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor, callback: (v) => v + '%' },
        min: 0,
        max: 100,
      },
    },
  };

  // Compute aggregated sentiment from client data
  const aggregatedSentiment = useMemo(() => {
    if (clients.length && clients[0].sentiment_breakdown) {
      const sums = { positive: 0, neutral: 0, negative: 0 };
      clients.forEach((c) => {
        const b = c.sentiment_breakdown;
        sums.positive += b.positive || 0;
        sums.neutral += b.neutral || 0;
        sums.negative += b.negative || 0;
      });
      const total = sums.positive + sums.neutral + sums.negative || 1;
      return {
        positive: Math.round((sums.positive / total) * 100 * 10) / 10,
        neutral: Math.round((sums.neutral / total) * 100 * 10) / 10,
        negative: Math.round((sums.negative / total) * 100 * 10) / 10,
      };
    }
    return { positive: 0, neutral: 0, negative: 0 };
  }, [clients]);

  // ── Sentiment doughnut ──
  const sentimentChartData = {
    labels: ['Positive', 'Neutral', 'Negative'],
    datasets: [
      {
        data: [aggregatedSentiment.positive, aggregatedSentiment.neutral, aggregatedSentiment.negative],
        backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
        borderWidth: 0,
        cutout: '70%',
      },
    ],
  };

  const sentimentChartOptions = {
    plugins: {
      legend: { position: 'bottom', labels: { color: textColor, usePointStyle: true, padding: 16 } },
    },
  };

  const statusColor = {
    active: 'text-emerald-500 bg-emerald-500/10',
    idle: 'text-amber-500 bg-amber-500/10',
    training: 'text-blue-500 bg-blue-500/10',
    'in-progress': 'text-blue-500 bg-blue-500/10',
    completed: 'text-emerald-500 bg-emerald-500/10',
  };

  /* ── No backend → prompt user ── */
  if (!loading && !backendLive) {
    return (
      <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
        <Sidebar />
        <main className="ml-64 flex flex-1 items-center justify-center px-4 py-6">
          <div className="glass-card max-w-md p-10 text-center">
            <FiWifiOff className="mx-auto mb-4 text-5xl text-slate-400" />
            <h2 className="mb-2 font-display text-xl font-bold text-slate-800 dark:text-white">
              Backend Offline
            </h2>
            <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
              Start the backend server to see live data.
            </p>
            <code className="block rounded-lg bg-slate-100 p-3 text-left text-xs dark:bg-slate-800">
              cd backend<br />
              .\venv\Scripts\Activate.ps1<br />
              python main.py
            </code>
            <button
              onClick={loadData}
              className="btn-primary mt-6 w-full text-center"
            >
              <FiRefreshCw className="mr-2 inline" /> Retry Connection
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Sidebar */}
      <Sidebar />

      {/* Main */}
      <main className="ml-64 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[60vh] items-center justify-center">
            <LoadingSpinner size={48} />
          </div>
        ) : (
          <>
        {/* Header */}
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Analytics Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Global federation overview &middot; Last updated {metrics.lastUpdated ? new Date(metrics.lastUpdated).toLocaleTimeString() : 'N/A'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-full bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-500">
              <FiWifi className="text-xs" /> Live API
            </span>
            <button
              onClick={async () => {
                setSimulating(true);
                try { await runSimulation(2, 5); await loadData(); } catch {}
                setSimulating(false);
              }}
              disabled={simulating}
              className="flex items-center gap-1.5 rounded-full bg-accent-500/10 px-3 py-1.5 text-xs font-medium text-accent-500 transition hover:bg-accent-500/20 disabled:opacity-50"
            >
              <FiRefreshCw className={simulating ? 'animate-spin' : ''} />
              {simulating ? 'Running...' : 'Run Simulation'}
            </button>
            <span className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Federation Active
            </span>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard title="Total Clients" value={metrics.totalClients} decimals={0} icon="🏥" color="blue" delay={0} />
          <MetricCard title="Global Accuracy" value={metrics.globalAccuracy} suffix="%" decimals={1} icon="🎯" color="accent" delay={0.1} />
          <MetricCard title="Training Rounds" value={metrics.totalRounds} decimals={0} icon="🔄" color="pink" delay={0.2} />
          <MetricCard title="Data Points" value={metrics.totalDataPoints} decimals={0} icon="📊" color="green" delay={0.3} />
        </div>

        {/* Charts Row */}
        <div className="mb-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Accuracy Curve — 2 cols */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="glass-card col-span-1 p-6 xl:col-span-2"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                  Global Accuracy Curve
                </h3>
                <p className="text-xs text-slate-400">Accuracy and loss over training rounds</p>
              </div>
              <span className="rounded-lg bg-accent-500/10 px-3 py-1 text-xs font-medium text-accent-500">
                {liveRound} rounds
              </span>
            </div>
            <div className="chart-container h-72">
                {accData.length > 0 ? (
                  <Line data={accuracyChartData} options={accuracyChartOptions} />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    Run a simulation to see accuracy data
                  </div>
                )}
              </div>
          </motion.div>

          {/* Sentiment Distribution */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="glass-card p-6"
          >
            <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
              Sentiment Distribution
            </h3>
            <div className="chart-container mx-auto h-56 max-w-[220px]">
              <Doughnut data={sentimentChartData} options={sentimentChartOptions} />
            </div>
          </motion.div>
        </div>

        {/* Client Comparison + Activity */}
        <div className="mb-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Client Comparison */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="glass-card p-6"
          >
            <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
              Client Accuracy Comparison
            </h3>
            <div className="chart-container h-64">
              {comparison.labels.length > 0 ? (
                <Bar data={comparisonChartData} options={comparisonChartOptions} />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No client data yet
                </div>
              )}
            </div>
          </motion.div>

          {/* Activity Feed */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="glass-card p-6"
          >
            <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
              Recent Activity
            </h3>
            <div className="max-h-64 space-y-3 overflow-y-auto pr-2">
              {activity.length > 0 ? activity.map((a, idx) => (
                <div
                  key={a.id || idx}
                  className="flex items-start gap-3 rounded-xl p-3 transition hover:bg-slate-100/50 dark:hover:bg-slate-800/50"
                >
                  <span className="mt-0.5 text-lg">{a.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {a.client}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{a.message}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">{a.time}</span>
                </div>
              )) : (
                <div className="flex h-56 items-center justify-center text-sm text-slate-400">
                  No activity yet
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* Client Overview Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.45 }}
          className="glass-card mb-8 overflow-hidden p-6"
        >
          <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
            Client Overview
          </h3>
          {clients.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Organization</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">City</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Data Points</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Rounds</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Accuracy</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Status</th>
                  <th className="pb-3 font-semibold text-slate-500 dark:text-slate-400">Last Active</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((org) => {
                  const d = org;
                  const name = d.name || 'Unknown';
                  const city = d.city || '';
                  const color = d.color || '#6b7280';
                  const icon = d.icon || '🏥';
                  const dataSize = d.data_size || d.dataSize || 0;
                  const localRounds = d.local_rounds || d.localRounds || 0;
                  const accuracy = d.accuracy || 0;
                  const status = d.status || 'idle';
                  const lastActive = d.last_active || d.lastActive || '';
                  return (
                    <tr
                      key={d.id}
                      className="border-b border-slate-100 dark:border-slate-800 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-sm"
                            style={{ backgroundColor: color + '20', color: color }}
                          >
                            {icon}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-white">{name}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{city}</td>
                      <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-300">
                        {dataSize.toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-300">{localRounds}</td>
                      <td className="py-3 pr-4">
                        <span className="font-mono font-semibold text-accent-500">{accuracy}%</span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[status] || 'text-slate-500 bg-slate-500/10'}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </span>
                      </td>
                      <td className="py-3 text-xs text-slate-400">{lastActive}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          ) : (
            <div className="py-8 text-center text-sm text-slate-400">No clients loaded</div>
          )}
        </motion.div>

        {/* ── Malicious Client Detection ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.48 }}
          className="glass-card mb-8 overflow-hidden border-red-500/20 p-6"
        >
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-xl text-red-500">
                <FiAlertCircle />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">Malicious Client Detection</h3>
                <p className="text-xs text-slate-400">Anomaly-based poisoning attack detection across federation rounds</p>
              </div>
            </div>
            <span className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Monitoring Active
            </span>
          </div>

          {/* Flagged Clients */}
          <div className="mb-4 space-y-3">
            {detection?.alerts?.length > 0 ? (
              detection.alerts.map((alert, idx) => (
                <div key={idx} className={`flex items-center gap-4 rounded-xl border p-4 transition ${
                  alert.severity === 'high'
                    ? 'border-red-500/20 bg-red-500/5 hover:bg-red-500/10'
                    : 'border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10'
                }`}>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg text-sm" style={{ 
                    backgroundColor: alert.severity === 'high' ? '#ef444425' : '#f59e0b25',
                    color: alert.severity === 'high' ? '#ef4444' : '#f59e0b'
                  }}>
                    {alert.severity === 'high' ? '⚠️' : '⚡'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-800 dark:text-white">{alert.client_name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        alert.severity === 'high' ? 'bg-red-500/10 text-red-500' : 'bg-amber-500/10 text-amber-500'
                      }`}>
                        {alert.severity === 'high' ? 'Flagged' : 'Warning'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {alert.description} {alert.sigma_score > 0 && <span className="font-mono font-semibold">{alert.sigma_score}σ</span>}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-xs font-semibold ${alert.severity === 'high' ? 'text-red-400' : 'text-amber-400'}`}>
                      {alert.severity === 'high' ? 'High Risk' : 'Moderate'}
                    </p>
                    <p className="text-[10px] text-slate-400">{alert.timestamp || ''}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-center">
                <FiCheckCircle className="mx-auto mb-1 text-2xl text-emerald-500" />
                <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                  {detection ? 'All clients operating normally' : 'No detection scans yet — run a simulation'}
                </p>
              </div>
            )}
          </div>

          {/* Clean clients summary */}
          {detection?.clean_clients?.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {detection.clean_clients.map((c) => (
              <div key={c.client_name} className="rounded-lg bg-slate-100 p-3 text-center dark:bg-slate-800/50">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">{c.risk_level || 'Clean'}</span>
                </div>
                <p className="mt-1 truncate text-xs font-medium text-slate-700 dark:text-slate-300">{c.client_name}</p>
                <p className="font-mono text-sm font-bold text-slate-800 dark:text-white">{c.sigma_deviation || 0}σ</p>
              </div>
            ))}
          </div>
          )}

          {/* Stats bar */}
          {detection && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-slate-100 px-4 py-3 text-xs dark:bg-slate-800/50">
            <span className="text-slate-500 dark:text-slate-400">Detection Method: <span className="font-medium text-slate-700 dark:text-slate-200">{detection.method}</span></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-500 dark:text-slate-400">Threshold: <span className="font-mono font-medium text-slate-700 dark:text-slate-200">{detection.threshold}σ</span></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-500 dark:text-slate-400">Last Scan: <span className="font-medium text-slate-700 dark:text-slate-200">{detection.last_scan}</span></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-500 dark:text-slate-400">Flagged: <span className="font-mono font-semibold text-red-400">{detection.flagged_count}</span> / {detection.total_clients} clients</span>
          </div>
          )}
        </motion.div>

        {/* Training History Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="glass-card overflow-hidden p-6"
        >
          <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
            Training History
          </h3>
          {history.length > 0 ? (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white/80 backdrop-blur dark:bg-slate-900/80">
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Client</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Date</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Epochs</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Accuracy</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Loss</th>
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Duration</th>
                  <th className="pb-3 font-semibold text-slate-500 dark:text-slate-400">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row, i) => (
                  <tr
                    key={`${row.clientName || row.client_name}-${row.id || i}`}
                    className="border-b border-slate-100 dark:border-slate-800"
                  >
                    <td className="py-2.5 pr-4">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: row.clientColor || row.client_color || '#6b7280' }}
                        />
                        <span className="text-slate-700 dark:text-slate-300">{row.clientName || row.client_name}</span>
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{row.date}</td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{row.epochs}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-accent-500">{row.accuracy}%</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-500">{row.loss}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{row.duration}</td>
                    <td className="py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[row.status] || 'text-slate-400 bg-slate-100'}`}
                      >
                        {row.status === 'completed' ? <FiCheckCircle className="text-[10px]" /> : <FiAlertCircle className="text-[10px]" />}
                        {(row.status || 'unknown').charAt(0).toUpperCase() + (row.status || 'unknown').slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          ) : (
            <div className="py-8 text-center text-sm text-slate-400">
              No training history — run a simulation to get started
            </div>
          )}
        </motion.div>
          </>
        )}
      </main>
    </div>
  );
}
