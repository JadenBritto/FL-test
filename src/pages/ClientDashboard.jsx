import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Line, Doughnut } from 'react-chartjs-2';
import confetti from 'canvas-confetti';
import {
  FiPlay,
  FiDatabase,
  FiTarget,
  FiClock,
  FiCheckCircle,
  FiTrendingUp,
  FiZap,
  FiWifi,
  FiWifiOff,
} from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import MetricCard from '../components/MetricCard';
import FileUpload from '../components/FileUpload';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  checkBackend,
  fetchClientMetrics,
  fetchClientAccuracyCurve,
  fetchClientTrainingHistory,
  startClientTraining,
  uploadDataset,
  connectWebSocket,
} from '../services/api';

/* ── Training simulation config (fallback) ── */
const TOTAL_EPOCHS = 10;
const EPOCH_DURATION = 600; // ms per epoch

export default function ClientDashboard() {
  const { clientId: rawId } = useParams();
  const clientId = parseInt(rawId, 10) || 1;
  const { isDark } = useTheme();
  const { user } = useAuth();

  const [backendLive, setBackendLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    name: 'Loading...', city: '', color: '#8b5cf6', icon: '🏥',
    dataSize: 0, localRounds: 0, accuracy: 0, loss: 0,
    status: 'idle', lastActive: '', sentimentBreakdown: { positive: 0, neutral: 0, negative: 0 },
  });
  const [file, setFile] = useState(null);
  const [isTraining, setIsTraining] = useState(false);
  const [trainProgress, setTrainProgress] = useState(0);
  const [trainResult, setTrainResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [liveAccuracy, setLiveAccuracy] = useState([]);

  const trainTimerRef = useRef(null);

  /* ── Load from backend ── */
  const loadData = useCallback(async () => {
    const health = await checkBackend();
    const live = !!health;
    setBackendLive(live);
    if (!live) { setLoading(false); return; }
    try {
      const [metrics, curve, hist] = await Promise.all([
        fetchClientMetrics(clientId),
        fetchClientAccuracyCurve(clientId),
        fetchClientTrainingHistory(clientId),
      ]);
      if (metrics) {
        setData({
          name: metrics.name || 'Client',
          city: metrics.city || '',
          color: metrics.color || '#8b5cf6',
          icon: metrics.icon || '🏥',
          dataSize: metrics.data_size || 0,
          localRounds: metrics.local_rounds || 0,
          accuracy: metrics.accuracy || 0,
          loss: metrics.loss || 0,
          status: metrics.status || 'idle',
          lastActive: metrics.last_active || '',
          sentimentBreakdown: metrics.sentiment_breakdown || { positive: 0, neutral: 0, negative: 0 },
        });
      }
      if (curve?.accuracy?.length) setLiveAccuracy(curve.accuracy);
      if (hist?.length) setHistory(hist.map((r) => ({
        id: r.id, date: r.date, epochs: r.epochs, accuracy: r.accuracy,
        loss: r.loss, duration: r.duration, status: r.status,
      })));
    } catch (e) {
      console.warn('Client data fetch error:', e);
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => { loadData(); }, [loadData]);

  // WebSocket
  useEffect(() => {
    if (!backendLive) return;
    const cleanup = connectWebSocket((msg) => {
      if (msg.type === 'aggregation') loadData();
    });
    return cleanup;
  }, [backendLive, loadData]);

  /* ── Start Training ── */
  const startTraining = useCallback(async () => {
    if (!file || isTraining) return;
    setIsTraining(true);
    setTrainProgress(0);
    setTrainResult(null);

    if (backendLive) {
      // Real training via backend
      try {
        // Upload file first
        try { await uploadDataset(clientId, file); } catch {}
        const result = await startClientTraining(clientId, { epochs: TOTAL_EPOCHS });
        const newAcc = result.accuracy || 0;
        const newLoss = result.loss || 0;
        setTrainResult({ accuracy: newAcc, loss: newLoss, duration: `${result.elapsed || 0}s` });
        setTrainProgress(TOTAL_EPOCHS);
        if (newAcc > 0) setLiveAccuracy((prev) => [...prev, newAcc]);
        setHistory((prev) => [
          {
            id: prev.length + 1,
            date: new Date().toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' }),
            epochs: TOTAL_EPOCHS,
            accuracy: newAcc,
            loss: newLoss,
            duration: `${result.elapsed || 0}s`,
            status: 'completed',
          },
          ...prev,
        ]);
        confetti({ particleCount: 150, spread: 80, origin: { y: 0.65 }, colors: ['#8b5cf6', '#ec4899', '#3b82f6', '#10b981'] });
        await loadData();
      } catch (e) {
        console.error('Training error:', e);
        setTrainResult({ accuracy: 0, loss: 999, duration: '0s', error: e.message });
      }
      setIsTraining(false);
    } else {
      // Fallback: local simulation
      let epoch = 0;
      trainTimerRef.current = setInterval(() => {
        epoch++;
        setTrainProgress(epoch);
        if (epoch >= TOTAL_EPOCHS) {
          clearInterval(trainTimerRef.current);
          const newAcc = parseFloat((data.accuracy + (Math.random() * 0.8 + 0.1)).toFixed(1));
          const newLoss = parseFloat((data.loss - Math.random() * 0.03).toFixed(3));
          const result = {
            accuracy: Math.min(99.0, newAcc),
            loss: Math.max(0.05, newLoss),
            duration: `${(TOTAL_EPOCHS * EPOCH_DURATION / 1000).toFixed(0)}s`,
          };
          setTrainResult(result);
          setIsTraining(false);
          setLiveAccuracy((prev) => [...prev, result.accuracy]);
          setHistory((prev) => [
            {
              id: prev.length + 1,
              date: new Date().toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' }),
              epochs: TOTAL_EPOCHS,
              accuracy: result.accuracy,
              loss: result.loss,
              duration: result.duration,
              status: 'completed',
            },
            ...prev,
          ]);
          confetti({ particleCount: 150, spread: 80, origin: { y: 0.65 }, colors: ['#8b5cf6', '#ec4899', '#3b82f6', '#10b981'] });
        }
      }, EPOCH_DURATION);
    }
  }, [file, isTraining, data.accuracy, data.loss, backendLive, clientId, loadData]);

  useEffect(() => {
    return () => {
      if (trainTimerRef.current) clearInterval(trainTimerRef.current);
    };
  }, []);

  /* ── Chart configs ── */
  const gridColor = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(148,163,184,0.15)';
  const textColor = isDark ? '#94a3b8' : '#64748b';

  const accuracyChartData = useMemo(
    () => ({
      labels: liveAccuracy.map((_, i) => `R${i + 1}`),
      datasets: [
        {
          label: 'Local Accuracy (%)',
          data: liveAccuracy,
          borderColor: data.color,
          backgroundColor: data.color + '15',
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: data.color,
          borderWidth: 2.5,
        },
      ],
    }),
    [liveAccuracy, data.color]
  );

  const accuracyChartOptions = {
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
      x: { grid: { color: gridColor }, ticks: { color: textColor, maxTicksLimit: 12 } },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor, callback: (v) => v + '%' },
        min: 0,
        max: 100,
      },
    },
    interaction: { intersect: false, mode: 'index' },
  };

  const sentimentChartData = {
    labels: ['Positive', 'Neutral', 'Negative'],
    datasets: [
      {
        data: [
          data.sentimentBreakdown.positive,
          data.sentimentBreakdown.neutral,
          data.sentimentBreakdown.negative,
        ],
        backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
        borderWidth: 0,
        cutout: '72%',
      },
    ],
  };

  const sentimentOptions = {
    plugins: {
      legend: { position: 'bottom', labels: { color: textColor, usePointStyle: true, padding: 14, font: { size: 12 } } },
    },
  };

  const statusColor = {
    completed: 'text-emerald-500 bg-emerald-500/10',
    'in-progress': 'text-blue-500 bg-blue-500/10',
  };

  /* ── Backend offline ── */
  if (!loading && !backendLive) {
    return (
      <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
        <Sidebar />
        <main className="ml-64 flex flex-1 items-center justify-center px-4 py-6">
          <div className="glass-card max-w-md p-10 text-center">
            <FiWifiOff className="mx-auto mb-4 text-5xl text-slate-400" />
            <h2 className="mb-2 font-display text-xl font-bold text-slate-800 dark:text-white">Backend Offline</h2>
            <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">Start the backend server to see live data.</p>
            <code className="block rounded-lg bg-slate-100 p-3 text-left text-xs dark:bg-slate-800">
              cd backend<br />.\.venv\Scripts\Activate.ps1<br />python main.py
            </code>
            <button onClick={loadData} className="btn-primary mt-6 w-full text-center">
              <FiWifi className="mr-2 inline" /> Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar />

      <main className="ml-64 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex min-h-[60vh] items-center justify-center"><LoadingSpinner size={48} /></div>
        ) : (
          <>
        {/* Header */}
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                style={{ backgroundColor: data.color + '20', color: data.color }}
              >
                {data.icon}
              </span>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {data.name}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {data.city} &middot; Client #{clientId}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-full bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-500">
              <FiWifi className="text-xs" /> Live API
            </span>
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium ${
                data.status === 'active'
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : data.status === 'training'
                  ? 'bg-blue-500/10 text-blue-500'
                  : 'bg-amber-500/10 text-amber-500'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
              {(data.status || 'idle').charAt(0).toUpperCase() + (data.status || 'idle').slice(1)}
            </span>
          </div>
        </div>

        {/* Metrics */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard title="Local Accuracy" value={data.accuracy} suffix="%" decimals={1} icon="🎯" color="accent" delay={0} />
          <MetricCard title="Data Points" value={data.dataSize} decimals={0} icon="📊" color="blue" delay={0.1} />
          <MetricCard title="Training Rounds" value={data.localRounds} decimals={0} icon="🔄" color="pink" delay={0.2} />
          <MetricCard title="Model Loss" value={data.loss} decimals={3} icon="📉" color="green" delay={0.3} />
        </div>

        {/* Training Section */}
        <div className="mb-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Upload & Train */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="glass-card p-6"
          >
            <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
              Local Training
            </h3>

            <FileUpload onFileSelected={setFile} className="mb-5" />

            {/* Training progress */}
            <AnimatePresence>
              {isTraining && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-5 overflow-hidden"
                >
                  <div className="rounded-xl bg-slate-100 p-4 dark:bg-slate-800/50">
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        Training Epoch {trainProgress}/{TOTAL_EPOCHS}
                      </span>
                      <span className="font-mono text-accent-500">
                        {((trainProgress / TOTAL_EPOCHS) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <motion.div
                        className="progress-bar-animated h-full rounded-full bg-gradient-to-r from-accent-500 to-highlight-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${(trainProgress / TOTAL_EPOCHS) * 100}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                      <LoadingSpinner size={16} />
                      <span>Processing local data — model updates stay on your device</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Result */}
            <AnimatePresence>
              {trainResult && !isTraining && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4"
                >
                  <div className="flex items-center gap-2 text-emerald-500">
                    <FiCheckCircle className="text-lg" />
                    <span className="text-sm font-semibold">Training Complete!</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-lg font-bold text-emerald-600">{trainResult.accuracy}%</p>
                      <p className="text-[11px] text-slate-400">Accuracy</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-emerald-600">{trainResult.loss}</p>
                      <p className="text-[11px] text-slate-400">Loss</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold text-emerald-600">{trainResult.duration}</p>
                      <p className="text-[11px] text-slate-400">Duration</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Train button */}
            <motion.button
              whileHover={{ scale: file && !isTraining ? 1.02 : 1 }}
              whileTap={{ scale: file && !isTraining ? 0.98 : 1 }}
              onClick={startTraining}
              disabled={!file || isTraining}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-base font-semibold text-white transition-all duration-300 ${
                !file || isTraining
                  ? 'cursor-not-allowed bg-slate-300 dark:bg-slate-700'
                  : 'bg-gradient-to-r from-accent-500 to-highlight-500 shadow-lg shadow-accent-500/25 hover:shadow-xl hover:shadow-accent-500/40'
              }`}
            >
              {isTraining ? (
                <>
                  <LoadingSpinner size={20} /> Training...
                </>
              ) : (
                <>
                  <FiPlay /> Start Local Training
                </>
              )}
            </motion.button>

            {!file && (
              <p className="mt-3 text-center text-xs text-slate-400">
                Upload a dataset file to begin training
              </p>
            )}
          </motion.div>

          {/* Sentiment Breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="glass-card p-6"
          >
            <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
              Sentiment Breakdown
            </h3>
            <div className="chart-container mx-auto h-56 max-w-[200px]">
              <Doughnut data={sentimentChartData} options={sentimentOptions} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: 'Positive', val: data.sentimentBreakdown.positive, color: '#10b981' },
                { label: 'Neutral', val: data.sentimentBreakdown.neutral, color: '#f59e0b' },
                { label: 'Negative', val: data.sentimentBreakdown.negative, color: '#ef4444' },
              ].map((s) => (
                <div key={s.label} className="rounded-lg bg-slate-100 p-3 text-center dark:bg-slate-800/50">
                  <p className="text-lg font-bold" style={{ color: s.color }}>
                    {s.val}%
                  </p>
                  <p className="text-[11px] text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Accuracy Curve */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="glass-card mb-8 p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                Training Progress
              </h3>
              <p className="text-xs text-slate-400">Local model accuracy over federated rounds</p>
            </div>
            <span
              className="rounded-lg px-3 py-1 text-xs font-medium"
              style={{ backgroundColor: data.color + '15', color: data.color }}
            >
              {liveAccuracy.length} rounds
            </span>
          </div>
          <div className="chart-container h-64">
            {liveAccuracy.length > 0 ? (
              <Line data={accuracyChartData} options={accuracyChartOptions} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Train a model to see progress
              </div>
            )}
          </div>
        </motion.div>

        {/* Training History Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="glass-card overflow-hidden p-6"
        >
          <h3 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
            Training History
          </h3>
          {history.length > 0 ? (
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white/80 backdrop-blur dark:bg-slate-900/80">
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">#</th>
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
                    key={row.id + '-' + i}
                    className="border-b border-slate-100 dark:border-slate-800"
                  >
                    <td className="py-2.5 pr-4 text-slate-400">{i + 1}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{row.date}</td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{row.epochs}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold" style={{ color: data.color }}>
                      {row.accuracy}%
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-500">{row.loss}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{row.duration}</td>
                    <td className="py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                          statusColor[row.status] || 'text-slate-400 bg-slate-100'
                        }`}
                      >
                        <FiCheckCircle className="text-[10px]" />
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
              No training history yet — upload data and train
            </div>
          )}
        </motion.div>
          </>
        )}
      </main>
    </div>
  );
}
