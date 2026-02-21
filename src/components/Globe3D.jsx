import { useRef, useEffect, useState } from 'react';
import { fetchConfig } from '../services/api';

/**
 * Canvas-based 3D rotating globe showing federated client locations.
 * Fetches client orgs from the backend API dynamically.
 */
function fibonacciSphere(n) {
  const pts = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = phi * i;
    pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
  }
  return pts;
}

function latLngToXYZ(lat, lng) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  return {
    x: -(Math.sin(phi) * Math.cos(theta)),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta),
  };
}

export default function Globe3D({ className = '', clients: propClients }) {
  const canvasRef = useRef(null);
  const rotRef = useRef(0);
  const [orgs, setOrgs] = useState(propClients || []);

  // Fetch org list from API if not passed as prop
  useEffect(() => {
    if (propClients?.length) { setOrgs(propClients); return; }
    fetchConfig().then((cfg) => {
      if (cfg?.client_orgs?.length) setOrgs(cfg.client_orgs);
    }).catch(() => {});
  }, [propClients]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const gridPts = fibonacciSphere(420);
    const clientPts = orgs.filter(c => c.lat && c.lng).map((c) => ({
      ...latLngToXYZ(c.lat, c.lng),
      color: c.color,
      name: c.city,
    }));

    let animId;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rotateY(p, angle) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return { x: p.x * cos - p.z * sin, y: p.y, z: p.x * sin + p.z * cos };
    }

    function render() {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.38;

      ctx.clearRect(0, 0, w, h);

      const angle = rotRef.current;

      // Globe glow
      const glow = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.3);
      glow.addColorStop(0, 'rgba(139, 92, 246, 0.06)');
      glow.addColorStop(0.5, 'rgba(139, 92, 246, 0.03)');
      glow.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Globe outline
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Grid dots
      const dots = [];
      gridPts.forEach((p) => {
        const rp = rotateY(p, angle);
        if (rp.z > -0.15) {
          const opacity = ((rp.z + 1) / 2) * 0.45;
          dots.push({
            x: cx + rp.x * radius,
            y: cy + rp.y * radius,
            z: rp.z,
            r: 1.2,
            color: `rgba(148, 163, 184, ${opacity})`,
            isClient: false,
          });
        }
      });

      // Client dots
      clientPts.forEach((p) => {
        const rp = rotateY(p, angle);
        const opacity = (rp.z + 1) / 2;
        dots.push({
          x: cx + rp.x * radius,
          y: cy + rp.y * radius,
          z: rp.z,
          r: 5,
          color: p.color,
          opacity,
          isClient: true,
          name: p.name,
        });
      });

      dots.sort((a, b) => a.z - b.z);

      // Lines between visible client dots
      const visibleClients = dots.filter((d) => d.isClient && d.z > -0.2);
      visibleClients.forEach((a, i) => {
        visibleClients.forEach((b, j) => {
          if (j <= i) return;
          const alpha = Math.min(a.opacity, b.opacity) * 0.35;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(139, 92, 246, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      });

      // Draw all dots
      dots.forEach((d) => {
        if (d.isClient) {
          if (d.z < -0.2) return;
          // Glow
          const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, 16);
          g.addColorStop(0, d.color + Math.round(d.opacity * 50).toString(16).padStart(2, '0'));
          g.addColorStop(1, d.color + '00');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(d.x, d.y, 16, 0, Math.PI * 2);
          ctx.fill();

          // Core dot
          ctx.globalAlpha = d.opacity;
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();

          // Pulse ring
          const pulse = (Date.now() % 2000) / 2000;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r + pulse * 12, 0, Math.PI * 2);
          ctx.strokeStyle = d.color;
          ctx.globalAlpha = d.opacity * (1 - pulse) * 0.5;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.globalAlpha = 1;

          // Label
          if (d.opacity > 0.55) {
            ctx.font = '500 11px Inter, sans-serif';
            ctx.fillStyle = d.color;
            ctx.globalAlpha = d.opacity * 0.9;
            ctx.fillText(d.name, d.x + 10, d.y + 4);
            ctx.globalAlpha = 1;
          }
        } else {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      rotRef.current += 0.004;
      animId = requestAnimationFrame(render);
    }

    resize();
    render();
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [orgs]);

  return (
    <canvas
      ref={canvasRef}
      className={`${className}`}
      style={{ width: '100%', height: '100%' }}
    />
  );
}
