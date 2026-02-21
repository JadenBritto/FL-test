import { motion } from 'framer-motion';
import AnimatedCounter from './AnimatedCounter';

/**
 * Dashboard metric card with animated counter and glassmorphism.
 */
export default function MetricCard({
  title,
  value,
  suffix = '',
  prefix = '',
  decimals = 1,
  icon,
  trend,
  trendLabel,
  color = 'accent',
  delay = 0,
}) {
  const colorMap = {
    accent: {
      bg: 'from-accent-500/20 to-accent-600/10',
      icon: 'text-accent-500',
      border: 'border-accent-500/20',
      trend: 'text-accent-400',
    },
    blue: {
      bg: 'from-blue-500/20 to-blue-600/10',
      icon: 'text-blue-500',
      border: 'border-blue-500/20',
      trend: 'text-blue-400',
    },
    pink: {
      bg: 'from-pink-500/20 to-pink-600/10',
      icon: 'text-pink-500',
      border: 'border-pink-500/20',
      trend: 'text-pink-400',
    },
    green: {
      bg: 'from-emerald-500/20 to-emerald-600/10',
      icon: 'text-emerald-500',
      border: 'border-emerald-500/20',
      trend: 'text-emerald-400',
    },
    cyan: {
      bg: 'from-cyan-500/20 to-cyan-600/10',
      icon: 'text-cyan-500',
      border: 'border-cyan-500/20',
      trend: 'text-cyan-400',
    },
  };

  const c = colorMap[color] || colorMap.accent;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className={`metric-glow glass-card bg-gradient-to-br ${c.bg} border ${c.border} p-6`}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <span className={`text-2xl ${c.icon}`}>{icon}</span>
      </div>

      <div className="mb-2 text-3xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
        <AnimatedCounter
          value={value}
          decimals={decimals}
          prefix={prefix}
          suffix={suffix}
          duration={2200}
        />
      </div>

      {trend !== undefined && (
        <div className="flex items-center gap-1 text-sm">
          <span className={trend >= 0 ? 'text-emerald-500' : 'text-red-400'}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
          <span className="text-slate-400 dark:text-slate-500">{trendLabel}</span>
        </div>
      )}
    </motion.div>
  );
}
