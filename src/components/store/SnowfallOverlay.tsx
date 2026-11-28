import React, { useEffect, useRef } from 'react';

interface SnowfallOverlayProps {
  tone?: 'light' | 'dark';
  className?: string;
}

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  opacity: number;
  layer: 0 | 1 | 2;
  twinkleSpeed: number;
}

function createFlakeSprite(size: number, tone: 'light' | 'dark', crisp: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (tone === 'dark') {
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(crisp ? 0.38 : 0.3, 'rgba(255, 255, 255, 0.92)');
    g.addColorStop(0.7, 'rgba(224, 242, 254, 0.28)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else {
    // Luminous pure-white glowing snow crystal with crisp icy prism halo so every flake pops cleanly
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(crisp ? 0.45 : 0.36, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.68, 'rgba(186, 230, 253, 0.48)');
    g.addColorStop(0.86, 'rgba(196, 181, 253, 0.18)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  if (crisp) {
    // Delicate 6-point white crystal star highlight inside mid-layer flakes
    ctx.save();
    ctx.translate(half, half);
    ctx.strokeStyle =
      tone === 'dark' ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(0.8, size * 0.048);
    ctx.lineCap = 'round';
    const arm = half * 0.48;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-arm, 0);
      ctx.lineTo(arm, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  return c;
}

/**
 * Silky 60fps 3-layer parallax white-glow snowfall overlay using pre-baked offscreen sprites.
 * Zero pointer interference, auto-pauses when tab is hidden, honors prefers-reduced-motion.
 */
export const SnowfallOverlay: React.FC<SnowfallOverlayProps> = ({
  tone = 'light',
  className = 'fixed inset-0 z-20',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      createFlakeSprite(14, tone, false),
      createFlakeSprite(24, tone, true),
      createFlakeSprite(36, tone, false),
    ];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let flakes: Flake[] = [];
    let rafId = 0;
    let paused = document.hidden;
    let lastTs = performance.now();

    const makeFlake = (randomY: boolean): Flake => {
      const roll = Math.random();
      const layer: 0 | 1 | 2 = roll < 0.46 ? 0 : roll < 0.85 ? 1 : 2;
      const radius =
        layer === 0
          ? 2.8 + Math.random() * 2.2
          : layer === 1
            ? 5.0 + Math.random() * 3.5
            : 8.8 + Math.random() * 4.6;
      const speedY =
        layer === 0
          ? 18 + Math.random() * 14
          : layer === 1
            ? 34 + Math.random() * 22
            : 52 + Math.random() * 26;
      const opacity =
        layer === 0
          ? 0.48 + Math.random() * 0.28
          : layer === 1
            ? 0.7 + Math.random() * 0.25
            : 0.42 + Math.random() * 0.25;

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -radius * 2 - Math.random() * 40,
        radius,
        speedY,
        driftAmp: layer === 0 ? 12 + Math.random() * 12 : layer === 1 ? 22 + Math.random() * 18 : 28 + Math.random() * 18,
        driftFreq: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        opacity,
        layer,
        twinkleSpeed: 0.9 + Math.random() * 1.4,
      };
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 768 ? 34 : 58;
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => makeFlake(true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) flakes.push(makeFlake(true));
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) lastTs = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const startTime = performance.now();
    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (paused) return;

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) * 0.001));
      lastTs = now;
      const t = (now - startTime) * 0.001;
      const windGust = Math.sin(t * 0.22) * 14 + Math.cos(t * 0.09) * 8;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        const sway = Math.sin(t * f.driftFreq + f.phase) * f.driftAmp;
        f.x += (windGust * (0.35 + f.layer * 0.35)) * dt;

        const drawX = f.x + sway;
        if (f.y > height + f.radius * 2.5) {
          flakes[i] = makeFlake(false);
          continue;
        }
        if (f.x < -50) f.x = width + 40;
        else if (f.x > width + 50) f.x = -40;

        const twinkle = 0.82 + 0.18 * Math.sin(t * f.twinkleSpeed + f.phase);
        ctx.globalAlpha = Math.min(1, f.opacity * twinkle);
        const sprite = sprites[f.layer];
        const size = f.radius * 2;
        ctx.drawImage(sprite, drawX - f.radius, f.y - f.radius, size, size);
      }
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [tone]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none block ${className}`}
    />
  );
};
