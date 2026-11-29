import React, { useEffect, useRef } from 'react';

interface LiveAmbientBackdropProps {
  variant?: 'ambient' | 'hero' | 'prism' | 'premium';
  theme?: 'light' | 'dark';
  className?: string;
}

/**
 * Ultra-smooth, zero-lag live video-like cinema motion & luminous mixed-color backdrop:
 * - "ambient": Adapts seamlessly to White Glow (Light) & Deep Aurora Midnight (Dark) themes,
 *   driven 100% by GPU-composited transforms (0ms JS cost, never hangs on mobile).
 * - "hero" & "prism": Real-time live video-like fluid aurora canvas (~30fps, dpr=1) with luminous
 *   white-core glowing silk ribbons, mixed-color volumetric blooms, diagonal white spotlight beams,
 *   and sparkling bokeh — plays instantly on all devices, auto-pauses when offscreen or hidden.
 */
export const LiveAmbientBackdrop: React.FC<LiveAmbientBackdropProps> = ({
  variant = 'ambient',
  theme = 'light',
  className = 'absolute inset-0 w-full h-full',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (variant === 'ambient') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let paused = document.hidden;
    let inView = true;
    let lastDrawTime = 0;
    const FRAME_INTERVAL_MS = 33; // Silky ~30fps live video motion with zero lag

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent
        ? parent.getBoundingClientRect()
        : { width: window.innerWidth, height: 300 };
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.01 },
          )
        : null;
    intersectionObserver?.observe(canvas);

    const isPrism = variant === 'prism';
    const isPremium = variant === 'premium';

    const drawCinema = (t: number) => {
      // Rich luxury mixed-color dark cinema base
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      if (isPremium) {
        baseGrad.addColorStop(0, '#12072b');
        baseGrad.addColorStop(0.42, '#221054');
        baseGrad.addColorStop(0.76, '#0d2659');
        baseGrad.addColorStop(1, '#1d0b3a');
      } else if (isPrism) {
        baseGrad.addColorStop(0, '#0d0928');
        baseGrad.addColorStop(0.46, '#1a1447');
        baseGrad.addColorStop(1, '#092a42');
      } else {
        baseGrad.addColorStop(0, '#051520');
        baseGrad.addColorStop(0.48, '#082930');
        baseGrad.addColorStop(1, '#14173c');
      }
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      const maxDim = Math.max(width, height);

      // 5 fluid mixed-color + radiant PURE WHITE GLOW volumetric blooms
      const orbs = isPremium
        ? [
            {
              x: width * (0.2 + 0.18 * Math.sin(t * 0.56)),
              y: height * (0.22 + 0.22 * Math.cos(t * 0.44)),
              r: maxDim * 0.6,
              c0: 'rgba(168, 85, 247, 0.58)',
              c1: 'rgba(168, 85, 247, 0)',
            },
            {
              x: width * (0.82 + 0.15 * Math.cos(t * 0.48)),
              y: height * (0.26 + 0.22 * Math.sin(t * 0.4)),
              r: maxDim * 0.58,
              c0: 'rgba(56, 189, 248, 0.54)',
              c1: 'rgba(56, 189, 248, 0)',
            },
            {
              x: width * (0.5 + 0.26 * Math.sin(t * 0.36 + 1.2)),
              y: height * (0.84 + 0.14 * Math.cos(t * 0.38)),
              r: maxDim * 0.58,
              c0: 'rgba(236, 72, 153, 0.48)',
              c1: 'rgba(236, 72, 153, 0)',
            },
            {
              x: width * (0.24 + 0.22 * Math.cos(t * 0.32 + 2.1)),
              y: height * (0.76 + 0.18 * Math.sin(t * 0.34)),
              r: maxDim * 0.5,
              c0: 'rgba(99, 102, 241, 0.46)',
              c1: 'rgba(99, 102, 241, 0)',
            },
            {
              x: width * (0.5 + 0.22 * Math.sin(t * 0.46 + 0.5)),
              y: height * (0.4 + 0.18 * Math.cos(t * 0.42)),
              r: maxDim * 0.4,
              c0: 'rgba(255, 255, 255, 0.34)',
              c1: 'rgba(255, 255, 255, 0)',
            },
          ]
        : isPrism
        ? [
            {
              x: width * (0.18 + 0.16 * Math.sin(t * 0.48)),
              y: height * (0.24 + 0.2 * Math.cos(t * 0.38)),
              r: maxDim * 0.56,
              c0: 'rgba(139, 92, 246, 0.52)',
              c1: 'rgba(139, 92, 246, 0)',
            },
            {
              x: width * (0.82 + 0.14 * Math.cos(t * 0.42)),
              y: height * (0.24 + 0.2 * Math.sin(t * 0.36)),
              r: maxDim * 0.54,
              c0: 'rgba(14, 165, 233, 0.48)',
              c1: 'rgba(14, 165, 233, 0)',
            },
            {
              x: width * (0.52 + 0.24 * Math.sin(t * 0.31 + 1.4)),
              y: height * (0.85 + 0.14 * Math.cos(t * 0.33)),
              r: maxDim * 0.54,
              c0: 'rgba(236, 72, 153, 0.40)',
              c1: 'rgba(236, 72, 153, 0)',
            },
            {
              x: width * (0.28 + 0.22 * Math.cos(t * 0.29 + 2.4)),
              y: height * (0.78 + 0.16 * Math.sin(t * 0.32)),
              r: maxDim * 0.48,
              c0: 'rgba(16, 185, 129, 0.36)',
              c1: 'rgba(16, 185, 129, 0)',
            },
            // Radiant white-core glow illuminating the mixed colors
            {
              x: width * (0.5 + 0.26 * Math.sin(t * 0.4 + 0.6)),
              y: height * (0.42 + 0.2 * Math.cos(t * 0.34)),
              r: maxDim * 0.38,
              c0: 'rgba(255, 255, 255, 0.28)',
              c1: 'rgba(255, 255, 255, 0)',
            },
          ]
        : [
            {
              x: width * (0.16 + 0.17 * Math.sin(t * 0.46)),
              y: height * (0.22 + 0.2 * Math.cos(t * 0.38)),
              r: maxDim * 0.56,
              c0: 'rgba(16, 185, 129, 0.50)',
              c1: 'rgba(16, 185, 129, 0)',
            },
            {
              x: width * (0.84 + 0.14 * Math.cos(t * 0.41)),
              y: height * (0.22 + 0.22 * Math.sin(t * 0.34)),
              r: maxDim * 0.54,
              c0: 'rgba(6, 182, 212, 0.46)',
              c1: 'rgba(6, 182, 212, 0)',
            },
            {
              x: width * (0.55 + 0.22 * Math.sin(t * 0.3 + 1.6)),
              y: height * (0.86 + 0.14 * Math.cos(t * 0.31)),
              r: maxDim * 0.56,
              c0: 'rgba(139, 92, 246, 0.40)',
              c1: 'rgba(139, 92, 246, 0)',
            },
            {
              x: width * (0.25 + 0.24 * Math.cos(t * 0.26 + 2.8)),
              y: height * (0.76 + 0.16 * Math.sin(t * 0.28)),
              r: maxDim * 0.46,
              c0: 'rgba(244, 114, 182, 0.28)',
              c1: 'rgba(244, 114, 182, 0)',
            },
            // Radiant white-core glow illuminating the mixed colors
            {
              x: width * (0.48 + 0.26 * Math.cos(t * 0.38 + 0.9)),
              y: height * (0.38 + 0.18 * Math.sin(t * 0.32)),
              r: maxDim * 0.38,
              c0: 'rgba(255, 255, 255, 0.27)',
              c1: 'rgba(255, 255, 255, 0)',
            },
          ];

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const orb of orbs) {
        const g = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        g.addColorStop(0, orb.c0);
        g.addColorStop(1, orb.c1);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // 2 crossing sweeping diagonal WHITE GLOW cinema spotlight rays
      const beam1X = width * (0.5 + 0.52 * Math.sin(t * 0.38));
      const beam1 = ctx.createLinearGradient(beam1X - width * 0.24, 0, beam1X + width * 0.24, height);
      beam1.addColorStop(0, 'rgba(255, 255, 255, 0)');
      beam1.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
      beam1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beam1;
      ctx.fillRect(0, 0, width, height);

      const beam2X = width * (0.5 + 0.48 * Math.cos(t * 0.27 + 1.8));
      const beam2 = ctx.createLinearGradient(beam2X + width * 0.2, 0, beam2X - width * 0.2, height);
      beam2.addColorStop(0, 'rgba(255, 255, 255, 0)');
      beam2.addColorStop(0.5, 'rgba(224, 242, 254, 0.10)');
      beam2.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beam2;
      ctx.fillRect(0, 0, width, height);

      // 4 flowing liquid-silk mixed-color aurora ribbons with glowing PURE WHITE caustic crests
      const ribbonCount = 4;
      const stepX = 30;
      for (let i = 0; i < ribbonCount; i += 1) {
        const yBase = height * (0.22 + i * 0.19);
        const amp = Math.max(15, height * (0.08 + i * 0.017));
        const freq = 0.0044 + i * 0.0011;
        const speed = t * (0.68 + i * 0.15) + i * 1.5;

        const pts: Array<[number, number]> = [];
        for (let x = 0; x <= width + stepX; x += stepX) {
          const y =
            yBase +
            Math.sin(x * freq + speed) * amp +
            Math.cos(x * freq * 0.6 - speed * 0.78) * (amp * 0.46);
          pts.push([x, y]);
        }

        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let k = 0; k < pts.length; k += 1) {
          ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.lineTo(width, height);
        ctx.closePath();

        const waveGrad = ctx.createLinearGradient(0, yBase - amp, width, yBase + amp * 1.6);
        if (i === 0) {
          waveGrad.addColorStop(0, 'rgba(52, 211, 153, 0.10)');
          waveGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
          waveGrad.addColorStop(1, 'rgba(56, 189, 248, 0.10)');
        } else if (i === 1) {
          waveGrad.addColorStop(0, 'rgba(139, 92, 246, 0.10)');
          waveGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.18)');
          waveGrad.addColorStop(1, 'rgba(236, 72, 153, 0.09)');
        } else if (i === 2) {
          waveGrad.addColorStop(0, 'rgba(16, 185, 129, 0.10)');
          waveGrad.addColorStop(0.5, 'rgba(167, 243, 208, 0.15)');
          waveGrad.addColorStop(1, 'rgba(139, 92, 246, 0.10)');
        } else {
          waveGrad.addColorStop(0, 'rgba(244, 114, 182, 0.08)');
          waveGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
          waveGrad.addColorStop(1, 'rgba(45, 212, 191, 0.09)');
        }
        ctx.fillStyle = waveGrad;
        ctx.fill();

        // Soft glowing white aura along silk wave crest
        ctx.beginPath();
        for (let k = 0; k < pts.length; k += 1) {
          if (k === 0) ctx.moveTo(pts[k][0], pts[k][1]);
          else ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Crisp pure-white luminous thread on top
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(224, 242, 254, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // 22 luminous white-glow floating bokeh glints inside the cinema frame
      for (let p = 0; p < 22; p += 1) {
        const seed = p * 73.13;
        const px =
          ((seed * 19.7 + t * (10 + (p % 4) * 4) + Math.sin(t * 0.75 + seed) * 16) %
            (width + 36)) -
          18;
        const py =
          height -
          (((seed * 13.7 + t * (12 + (p % 3) * 6)) % (height + 30)) - 15);
        const pr = 1.2 + (p % 4) * 0.75;
        const alpha = 0.28 + 0.28 * Math.sin(t * 1.9 + seed);

        // Soft white glow halo
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.26).toFixed(3)})`;
        ctx.fill();

        // Bright pure white sparkle core
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      ctx.restore();
    };

    if (reducedMotion) {
      drawCinema(2.4);
      return () => {
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
      };
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      if (!paused && inView && now - lastDrawTime >= FRAME_INTERVAL_MS) {
        lastDrawTime = now;
        drawCinema((now - startTime) * 0.001);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      paused = document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [variant]);

  if (variant === 'ambient') {
    const isDark = theme === 'dark';
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none overflow-hidden transition-colors duration-300 ${className}`}
        style={{
          background: isDark
            ? 'linear-gradient(135deg, #040712 0%, #091124 34%, #100b26 68%, #04151a 100%)'
            : 'linear-gradient(135deg, #f7fcff 0%, #eef7ff 28%, #f8f2ff 60%, #eefcf8 100%)',
        }}
      >
        {/* Vibrant Mixed-Color Floating Orbs (100% GPU-composited, 0ms JS overhead) */}
        <div
          className="ambient-orb-1 absolute -top-36 -left-24 w-[56vmax] h-[56vmax] rounded-full opacity-95"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(16, 185, 129, 0.24) 0%, rgba(20, 184, 166, 0.10) 42%, rgba(16, 185, 129, 0) 70%)'
              : 'radial-gradient(circle, rgba(16, 185, 129, 0.30) 0%, rgba(45, 212, 191, 0.14) 42%, rgba(16, 185, 129, 0) 70%)',
          }}
        />
        <div
          className="ambient-orb-2 absolute -top-20 -right-28 w-[54vmax] h-[54vmax] rounded-full opacity-95"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(14, 165, 233, 0.24) 0%, rgba(139, 92, 246, 0.15) 46%, rgba(14, 165, 233, 0) 72%)'
              : 'radial-gradient(circle, rgba(14, 165, 233, 0.28) 0%, rgba(139, 92, 246, 0.16) 46%, rgba(14, 165, 233, 0) 72%)',
          }}
        />
        <div
          className="ambient-orb-3 absolute -bottom-36 left-[12%] w-[58vmax] h-[58vmax] rounded-full opacity-90"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(139, 92, 246, 0.24) 0%, rgba(236, 72, 153, 0.10) 45%, rgba(139, 92, 246, 0) 72%)'
              : 'radial-gradient(circle, rgba(139, 92, 246, 0.25) 0%, rgba(244, 114, 182, 0.13) 45%, rgba(139, 92, 246, 0) 72%)',
          }}
        />
        <div
          className="ambient-orb-4 absolute bottom-[6%] -right-24 w-[46vmax] h-[46vmax] rounded-full opacity-85"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(56, 189, 248, 0.20) 0%, rgba(16, 185, 129, 0.10) 44%, rgba(56, 189, 248, 0) 72%)'
              : 'radial-gradient(circle, rgba(244, 114, 182, 0.22) 0%, rgba(251, 191, 36, 0.12) 44%, rgba(244, 114, 182, 0) 72%)',
          }}
        />

        {/* Luminous Core Aura */}
        <div
          className="ambient-orb-white absolute top-[12%] left-[18%] w-[64vmax] h-[64vmax] rounded-full"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(224, 242, 254, 0.08) 0%, rgba(139, 92, 246, 0.05) 38%, rgba(15, 23, 42, 0) 70%)'
              : 'radial-gradient(circle, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.56) 36%, rgba(255, 255, 255, 0) 70%)',
          }}
        />

        {/* Dual Crossing Cinema Light Beams */}
        <div
          className="ambient-beam absolute inset-y-0 -left-1/3 w-[78%]"
          style={{
            background: isDark
              ? 'linear-gradient(112deg, rgba(255,255,255,0) 18%, rgba(125,211,252,0.09) 50%, rgba(255,255,255,0) 82%)'
              : 'linear-gradient(112deg, rgba(255,255,255,0) 18%, rgba(255,255,255,0.78) 50%, rgba(255,255,255,0) 82%)',
          }}
        />
        <div
          className="ambient-beam-reverse absolute inset-y-0 -right-1/3 w-[68%]"
          style={{
            background: isDark
              ? 'linear-gradient(68deg, rgba(255,255,255,0) 20%, rgba(167,139,250,0.08) 50%, rgba(255,255,255,0) 80%)'
              : 'linear-gradient(68deg, rgba(255,255,255,0) 20%, rgba(255,255,255,0.62) 50%, rgba(255,255,255,0) 80%)',
          }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none block ${className}`}
    />
  );
};
