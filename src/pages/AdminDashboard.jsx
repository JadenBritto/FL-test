import { useState, useEffect, useMemo } from 'react';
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
} from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import Sidebar from '../components/Sidebar';
import MetricCard from '../components/MetricCard';
import {
  globalMetrics,
  globalAccuracyData,
  globalLossData,
  roundLabels,
  clientComparisonData,
  allTrainingHistory,
  sentimentDistribution,
  recentActivity,
  CLIENT_ORGS,
  clientData,
} from '../data/dummyData';

export default function AdminDashboard() {
  const { isDark } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [liveRound, setLiveRound] = useState(globalAccuracyData.length);

  // Simulate live data updates
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveRound((prev) => prev); // trigger re-render for clock
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const gridColor = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(148,163,184,0.15)';
  const textColor = isDark ? '#94a3b8' : '#64748b';

  // ── Accuracy curve chart config ──
  const accuracyChartData = useMemo(
    () => ({
      labels: roundLabels.slice(0, liveRound),
      datasets: [
        {
          label: 'Global Accuracy (%)',
          data: globalAccuracyData.slice(0, liveRound),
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
          data: globalLossData.slice(0, liveRound).map((v) => v * 40), // scaled for visual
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
    [liveRound]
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
        min: 50,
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
      labels: clientComparisonData.labels,
      datasets: [
        {
          label: 'Accuracy (%)',
          data: clientComparisonData.accuracy,
          backgroundColor: clientComparisonData.colors.map((c) => c + 'cc'),
          borderColor: clientComparisonData.colors,
          borderWidth: 2,
          borderRadius: 8,
          barPercentage: 0.6,
        },
      ],
    }),
    []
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
        min: 80,
        max: 100,
      },
    },
  };

  // ── Sentiment doughnut ──
  const sentimentChartData = {
    labels: ['Positive', 'Neutral', 'Negative'],
    datasets: [
      {
        data: [sentimentDistribution.positive, sentimentDistribution.neutral, sentimentDistribution.negative],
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

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Sidebar */}
      <Sidebar />

      {/* Main – offset by sidebar width so content isn't hidden behind fixed sidebar */}
      <main className="ml-64 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Analytics Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Global federation overview &middot; Last updated {new Date(globalMetrics.lastUpdated).toLocaleTimeString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Federation Active
            </span>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total Clients"
            value={globalMetrics.totalClients}
            decimals={0}
            icon="🏥"
            trend={25}
            trendLabel="this month"
            color="blue"
            delay={0}
          />
          <MetricCard
            title="Global Accuracy"
            value={globalMetrics.globalAccuracy}
            suffix="%"
            decimals={1}
            icon="🎯"
            trend={3.8}
            trendLabel="vs last week"
            color="accent"
            delay={0.1}
          />
          <MetricCard
            title="Training Rounds"
            value={globalMetrics.totalRounds}
            decimals={0}
            icon="🔄"
            trend={12}
            trendLabel="this week"
            color="pink"
            delay={0.2}
          />
          <MetricCard
            title="Data Points"
            value={globalMetrics.totalDataPoints}
            decimals={0}
            icon="📊"
            trend={8.5}
            trendLabel="total growth"
            color="green"
            delay={0.3}
          />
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
              <Line data={accuracyChartData} options={accuracyChartOptions} />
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
              <Bar data={comparisonChartData} options={comparisonChartOptions} />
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
              {recentActivity.map((a) => (
                <div
                  key={a.id}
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
              ))}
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
                {CLIENT_ORGS.map((org) => {
                  const d = clientData[org.id];
                  return (
                    <tr
                      key={org.id}
                      className="border-b border-slate-100 dark:border-slate-800 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-sm"
                            style={{ backgroundColor: org.color + '20', color: org.color }}
                          >
                            {org.icon}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-white">{org.name}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{org.city}</td>
                      <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-300">
                        {d.dataSize.toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-300">{d.localRounds}</td>
                      <td className="py-3 pr-4">
                        <span className="font-mono font-semibold text-accent-500">{d.accuracy}%</span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[d.status]}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {d.status.charAt(0).toUpperCase() + d.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-3 text-xs text-slate-400">{d.lastActive}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
            {/* Flagged — suspicious */}
            <div className="flex items-center gap-4 rounded-xl border border-red-500/20 bg-red-500/5 p-4 transition hover:bg-red-500/10">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/15 text-sm" style={{ color: '#ef4444' }}>
                ⚠️
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800 dark:text-white">Midwest Medical Center</span>
                  <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-500">Flagged</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Gradient divergence score <span className="font-mono font-semibold text-red-400">3.82σ</span> above mean — possible data poisoning detected at round 39
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-red-400">High Risk</p>
                <p className="text-[10px] text-slate-400">1 hour ago</p>
              </div>
            </div>

            {/* Flagged — moderate warning */}
            <div className="flex items-center gap-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 transition hover:bg-amber-500/10">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-sm" style={{ color: '#f59e0b' }}>
                ⚡
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800 dark:text-white">Seattle Analytics Lab</span>
                  <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-500">Warning</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Unusual weight update pattern — <span className="font-mono font-semibold text-amber-400">2.14σ</span> deviation at round 42. Under observation.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-amber-400">Moderate</p>
                <p className="text-[10px] text-slate-400">35 min ago</p>
              </div>
            </div>
          </div>

          {/* Clean clients summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { name: "St. Mary's Hospital", score: 0.12, status: 'clean', color: '#3b82f6' },
              { name: 'Pacific Health', score: 0.08, status: 'clean', color: '#10b981' },
              { name: 'Boston Research', score: 0.21, status: 'clean', color: '#8b5cf6' },
              { name: 'Global Model', score: 0.05, status: 'nominal', color: '#06b6d4' },
            ].map((c) => (
              <div key={c.name} className="rounded-lg bg-slate-100 p-3 text-center dark:bg-slate-800/50">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">{c.status}</span>
                </div>
                <p className="mt-1 truncate text-xs font-medium text-slate-700 dark:text-slate-300">{c.name}</p>
                <p className="font-mono text-sm font-bold text-slate-800 dark:text-white">{c.score}σ</p>
              </div>
            ))}
          </div>

          {/* Stats bar */}
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-slate-100 px-4 py-3 text-xs dark:bg-slate-800/50">
            <span className="text-slate-500 dark:text-slate-400">Detection Method: <span className="font-medium text-slate-700 dark:text-slate-200">Multi-Krum + Cosine Similarity</span></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-500 dark:text-slate-400">Threshold: <span className="font-mono font-medium text-slate-700 dark:text-slate-200">2.0σ</span></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-500 dark:text-slate-400">Last Scan: <span className="font-medium text-slate-700 dark:text-slate-200">2 min ago</span></span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-500 dark:text-slate-400">Flagged: <span className="font-mono font-semibold text-red-400">2</span> / 5 clients</span>
          </div>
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
                {allTrainingHistory.map((row, i) => (
                  <tr
                    key={`${row.clientName}-${row.id}`}
                    className="border-b border-slate-100 dark:border-slate-800"
                  >
                    <td className="py-2.5 pr-4">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: row.clientColor }}
                        />
                        <span className="text-slate-700 dark:text-slate-300">{row.clientName}</span>
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{row.date}</td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{row.epochs}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-accent-500">{row.accuracy}%</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-500">{row.loss}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{row.duration}</td>
                    <td className="py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[row.status]}`}
                      >
                        {row.status === 'completed' ? <FiCheckCircle className="text-[10px]" /> : <FiAlertCircle className="text-[10px]" />}
                        {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
