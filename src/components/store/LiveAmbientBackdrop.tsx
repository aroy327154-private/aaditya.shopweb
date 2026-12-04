import React, { useEffect, useRef } from 'react';

export type LiveCinemaVariant =
  | 'ambient'
  | 'hero'
  | 'prism'
  | 'premium'
  | 'showcase'
  | 'cyber';

interface LiveAmbientBackdropProps {
  variant?: LiveCinemaVariant;
  theme?: 'light' | 'dark';
  className?: string;
}

/**
 * Next-gen, ultra-smooth live cinema motion & holographic backdrop engine:
 * - "ambient": Adapts to Crystal Pearl (Light) & Deep Obsidian-Sapphire (Dark) themes,
 *   driven 100% by GPU-composited transforms (0ms JS cost, buttery smooth on mobile).
 * - "hero" | "prism" | "premium" | "showcase" | "cyber": Real-time live video canvas (~30fps)
 *   featuring Royal Sapphire, Electric Cyan, Luminous Indigo, Holographic Rose, and VIP Gold
 *   volumetric blooms, orbital lens arcs, silk energy ribbons, constellation glints, and
 *   crossing cinema spotlights. Auto-pauses when offscreen or hidden.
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
    const FRAME_INTERVAL_MS = 33; // ~30fps live video smoothness with zero battery drain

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

    const drawCinema = (t: number) => {
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);

      if (variant === 'premium') {
        // Imperial Indigo × Amethyst × Champagne Gold VIP Cinema
        baseGrad.addColorStop(0, '#0c0622');
        baseGrad.addColorStop(0.42, '#1f0d4d');
        baseGrad.addColorStop(0.75, '#0b1e4a');
        baseGrad.addColorStop(1, '#1a0a36');
      } else if (variant === 'prism') {
        // Holographic Neon Prism Cinema
        baseGrad.addColorStop(0, '#090924');
        baseGrad.addColorStop(0.45, '#19134d');
        baseGrad.addColorStop(0.8, '#0c2754');
        baseGrad.addColorStop(1, '#220e3d');
      } else if (variant === 'showcase') {
        // Kinetic Plasma Sapphire × Violet × Cyan Showcase
        baseGrad.addColorStop(0, '#050b24');
        baseGrad.addColorStop(0.48, '#0f1f5c');
        baseGrad.addColorStop(0.82, '#083358');
        baseGrad.addColorStop(1, '#14124a');
      } else if (variant === 'cyber') {
        // Electric Ocean Cyan × Royal Cobalt Pulse
        baseGrad.addColorStop(0, '#040e24');
        baseGrad.addColorStop(0.46, '#08254d');
        baseGrad.addColorStop(1, '#0d1947');
      } else {
        // Flagship Hero: Deep Royal Sapphire × Electric Cyan × Luminous Indigo
        baseGrad.addColorStop(0, '#050b22');
        baseGrad.addColorStop(0.46, '#0b1f52');
        baseGrad.addColorStop(0.82, '#092e54');
        baseGrad.addColorStop(1, '#151245');
      }

      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      const maxDim = Math.max(width, height);

      // Volumetric flowing color nebula blooms
      const orbs =
        variant === 'premium'
          ? [
              {
                x: width * (0.18 + 0.18 * Math.sin(t * 0.62)),
                y: height * (0.22 + 0.22 * Math.cos(t * 0.46)),
                r: maxDim * 0.62,
                c0: 'rgba(168, 85, 247, 0.58)',
                c1: 'rgba(168, 85, 247, 0)',
              },
              {
                x: width * (0.82 + 0.15 * Math.cos(t * 0.52)),
                y: height * (0.24 + 0.22 * Math.sin(t * 0.44)),
                r: maxDim * 0.58,
                c0: 'rgba(56, 189, 248, 0.55)',
                c1: 'rgba(56, 189, 248, 0)',
              },
              {
                x: width * (0.52 + 0.25 * Math.sin(t * 0.4 + 1.1)),
                y: height * (0.82 + 0.14 * Math.cos(t * 0.42)),
                r: maxDim * 0.56,
                c0: 'rgba(245, 158, 11, 0.42)',
                c1: 'rgba(245, 158, 11, 0)',
              },
              {
                x: width * (0.24 + 0.22 * Math.cos(t * 0.36 + 2.1)),
                y: height * (0.76 + 0.18 * Math.sin(t * 0.38)),
                r: maxDim * 0.52,
                c0: 'rgba(236, 72, 153, 0.46)',
                c1: 'rgba(236, 72, 153, 0)',
              },
              {
                x: width * (0.5 + 0.22 * Math.sin(t * 0.48 + 0.5)),
                y: height * (0.4 + 0.18 * Math.cos(t * 0.42)),
                r: maxDim * 0.38,
                c0: 'rgba(255, 255, 255, 0.30)',
                c1: 'rgba(255, 255, 255, 0)',
              },
            ]
          : variant === 'prism'
            ? [
                {
                  x: width * (0.18 + 0.18 * Math.sin(t * 0.54)),
                  y: height * (0.22 + 0.2 * Math.cos(t * 0.42)),
                  r: maxDim * 0.58,
                  c0: 'rgba(99, 102, 241, 0.56)',
                  c1: 'rgba(99, 102, 241, 0)',
                },
                {
                  x: width * (0.84 + 0.14 * Math.cos(t * 0.48)),
                  y: height * (0.25 + 0.2 * Math.sin(t * 0.4)),
                  r: maxDim * 0.56,
                  c0: 'rgba(14, 165, 233, 0.54)',
                  c1: 'rgba(14, 165, 233, 0)',
                },
                {
                  x: width * (0.5 + 0.24 * Math.sin(t * 0.36 + 1.4)),
                  y: height * (0.86 + 0.14 * Math.cos(t * 0.38)),
                  r: maxDim * 0.56,
                  c0: 'rgba(236, 72, 153, 0.46)',
                  c1: 'rgba(236, 72, 153, 0)',
                },
                {
                  x: width * (0.26 + 0.22 * Math.cos(t * 0.32 + 2.4)),
                  y: height * (0.76 + 0.16 * Math.sin(t * 0.34)),
                  r: maxDim * 0.5,
                  c0: 'rgba(56, 189, 248, 0.40)',
                  c1: 'rgba(56, 189, 248, 0)',
                },
                {
                  x: width * (0.5 + 0.26 * Math.sin(t * 0.44 + 0.6)),
                  y: height * (0.4 + 0.2 * Math.cos(t * 0.36)),
                  r: maxDim * 0.36,
                  c0: 'rgba(255, 255, 255, 0.26)',
                  c1: 'rgba(255, 255, 255, 0)',
                },
              ]
            : variant === 'cyber'
              ? [
                  {
                    x: width * (0.2 + 0.2 * Math.sin(t * 0.58)),
                    y: height * (0.25 + 0.22 * Math.cos(t * 0.44)),
                    r: maxDim * 0.6,
                    c0: 'rgba(6, 182, 212, 0.56)',
                    c1: 'rgba(6, 182, 212, 0)',
                  },
                  {
                    x: width * (0.82 + 0.16 * Math.cos(t * 0.5)),
                    y: height * (0.28 + 0.2 * Math.sin(t * 0.42)),
                    r: maxDim * 0.58,
                    c0: 'rgba(37, 99, 235, 0.56)',
                    c1: 'rgba(37, 99, 235, 0)',
                  },
                  {
                    x: width * (0.52 + 0.24 * Math.sin(t * 0.38 + 1.5)),
                    y: height * (0.84 + 0.14 * Math.cos(t * 0.36)),
                    r: maxDim * 0.56,
                    c0: 'rgba(56, 189, 248, 0.44)',
                    c1: 'rgba(56, 189, 248, 0)',
                  },
                  {
                    x: width * (0.48 + 0.22 * Math.cos(t * 0.42 + 0.8)),
                    y: height * (0.4 + 0.18 * Math.sin(t * 0.36)),
                    r: maxDim * 0.38,
                    c0: 'rgba(224, 242, 254, 0.28)',
                    c1: 'rgba(224, 242, 254, 0)',
                  },
                ]
              : [
                  // Royal Sapphire × Electric Cyan × Luminous Indigo ("hero" & "showcase")
                  {
                    x: width * (0.16 + 0.19 * Math.sin(t * 0.54)),
                    y: height * (0.22 + 0.22 * Math.cos(t * 0.42)),
                    r: maxDim * 0.6,
                    c0: 'rgba(37, 99, 235, 0.60)',
                    c1: 'rgba(37, 99, 235, 0)',
                  },
                  {
                    x: width * (0.84 + 0.16 * Math.cos(t * 0.48)),
                    y: height * (0.22 + 0.22 * Math.sin(t * 0.38)),
                    r: maxDim * 0.58,
                    c0: 'rgba(6, 182, 212, 0.54)',
                    c1: 'rgba(6, 182, 212, 0)',
                  },
                  {
                    x: width * (0.54 + 0.24 * Math.sin(t * 0.34 + 1.6)),
                    y: height * (0.84 + 0.14 * Math.cos(t * 0.36)),
                    r: maxDim * 0.58,
                    c0: 'rgba(99, 102, 241, 0.50)',
                    c1: 'rgba(99, 102, 241, 0)',
                  },
                  {
                    x: width * (0.26 + 0.24 * Math.cos(t * 0.3 + 2.8)),
                    y: height * (0.76 + 0.16 * Math.sin(t * 0.32)),
                    r: maxDim * 0.46,
                    c0: 'rgba(168, 85, 247, 0.38)',
                    c1: 'rgba(168, 85, 247, 0)',
                  },
                  {
                    x: width * (0.48 + 0.26 * Math.cos(t * 0.44 + 0.9)),
                    y: height * (0.38 + 0.18 * Math.sin(t * 0.36)),
                    r: maxDim * 0.38,
                    c0: 'rgba(255, 255, 255, 0.28)',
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

      // Holographic orbital arc rings (distinctive live cinema signature)
      const cx = width * (0.76 + 0.08 * Math.sin(t * 0.35));
      const cy = height * (0.46 + 0.1 * Math.cos(t * 0.28));
      const baseRad = Math.min(width, height) * 0.46;
      for (let ring = 0; ring < 2; ring += 1) {
        const rad = baseRad * (0.72 + ring * 0.44);
        const startAng = t * (0.42 - ring * 0.18) + ring * 2.1;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, startAng, startAng + Math.PI * 1.15);
        ctx.strokeStyle =
          variant === 'premium'
            ? ring === 0
              ? 'rgba(251, 191, 36, 0.26)'
              : 'rgba(216, 180, 254, 0.22)'
            : ring === 0
              ? 'rgba(56, 189, 248, 0.26)'
              : 'rgba(165, 180, 252, 0.20)';
        ctx.lineWidth = ring === 0 ? 1.8 : 1.1;
        ctx.stroke();
      }

      // Crossing volumetric diagonal cinema spotlight rays
      const beam1X = width * (0.5 + 0.54 * Math.sin(t * 0.42));
      const beam1 = ctx.createLinearGradient(beam1X - width * 0.24, 0, beam1X + width * 0.24, height);
      beam1.addColorStop(0, 'rgba(255, 255, 255, 0)');
      beam1.addColorStop(0.5, 'rgba(224, 242, 254, 0.15)');
      beam1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beam1;
      ctx.fillRect(0, 0, width, height);

      const beam2X = width * (0.5 + 0.48 * Math.cos(t * 0.31 + 1.8));
      const beam2 = ctx.createLinearGradient(beam2X + width * 0.2, 0, beam2X - width * 0.2, height);
      beam2.addColorStop(0, 'rgba(255, 255, 255, 0)');
      beam2.addColorStop(0.5, variant === 'premium' ? 'rgba(253, 230, 138, 0.11)' : 'rgba(165, 180, 252, 0.12)');
      beam2.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beam2;
      ctx.fillRect(0, 0, width, height);

      // 4 flowing holographic silk aurora ribbons with luminous crests
      const ribbonCount = 4;
      const stepX = 28;
      for (let i = 0; i < ribbonCount; i += 1) {
        const yBase = height * (0.2 + i * 0.2);
        const amp = Math.max(14, height * (0.085 + i * 0.018));
        const freq = 0.0046 + i * 0.0011;
        const speed = t * (0.76 + i * 0.16) + i * 1.65;

        const pts: Array<[number, number]> = [];
        for (let x = 0; x <= width + stepX; x += stepX) {
          const y =
            yBase +
            Math.sin(x * freq + speed) * amp +
            Math.cos(x * freq * 0.62 - speed * 0.8) * (amp * 0.48);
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
        if (variant === 'premium') {
          if (i % 2 === 0) {
            waveGrad.addColorStop(0, 'rgba(168, 85, 247, 0.12)');
            waveGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.16)');
            waveGrad.addColorStop(1, 'rgba(56, 189, 248, 0.11)');
          } else {
            waveGrad.addColorStop(0, 'rgba(236, 72, 153, 0.11)');
            waveGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
            waveGrad.addColorStop(1, 'rgba(129, 140, 248, 0.11)');
          }
        } else if (i === 0) {
          waveGrad.addColorStop(0, 'rgba(37, 99, 235, 0.12)');
          waveGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
          waveGrad.addColorStop(1, 'rgba(56, 189, 248, 0.13)');
        } else if (i === 1) {
          waveGrad.addColorStop(0, 'rgba(99, 102, 241, 0.12)');
          waveGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.20)');
          waveGrad.addColorStop(1, 'rgba(168, 85, 247, 0.11)');
        } else if (i === 2) {
          waveGrad.addColorStop(0, 'rgba(6, 182, 212, 0.12)');
          waveGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.17)');
          waveGrad.addColorStop(1, 'rgba(99, 102, 241, 0.11)');
        } else {
          waveGrad.addColorStop(0, 'rgba(192, 132, 252, 0.10)');
          waveGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
          waveGrad.addColorStop(1, 'rgba(56, 189, 248, 0.10)');
        }
        ctx.fillStyle = waveGrad;
        ctx.fill();

        // Soft glowing aura along ribbon crest
        ctx.beginPath();
        for (let k = 0; k < pts.length; k += 1) {
          if (k === 0) ctx.moveTo(pts[k][0], pts[k][1]);
          else ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.strokeStyle =
          variant === 'premium' && i === 1
            ? 'rgba(251, 191, 36, 0.18)'
            : 'rgba(186, 230, 253, 0.16)';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Crisp luminous silk thread
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(255, 255, 255, 0.44)' : 'rgba(125, 211, 252, 0.36)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // Starlight particles + delicate constellation links on showcase/hero/premium
      const particleCount = variant === 'showcase' || variant === 'cyber' ? 18 : 24;
      const starPts: Array<[number, number]> = [];
      for (let p = 0; p < particleCount; p += 1) {
        const seed = p * 73.13;
        const px =
          ((seed * 19.7 + t * (12 + (p % 4) * 5) + Math.sin(t * 0.8 + seed) * 18) %
            (width + 36)) -
          18;
        const py =
          height -
          (((seed * 13.7 + t * (14 + (p % 3) * 6)) % (height + 30)) - 15);
        starPts.push([px, py]);
        const pr = 1.2 + (p % 4) * 0.72;
        const alpha = 0.3 + 0.3 * Math.sin(t * 2.1 + seed);

        ctx.beginPath();
        ctx.arc(px, py, pr * 2.8, 0, Math.PI * 2);
        ctx.fillStyle =
          variant === 'premium' && p % 3 === 0
            ? `rgba(253, 224, 71, ${(alpha * 0.28).toFixed(3)})`
            : `rgba(186, 230, 253, ${(alpha * 0.26).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Subtle holographic constellation threads between nearby glints
      const linkDist = Math.min(110, width * 0.22);
      ctx.lineWidth = 0.8;
      for (let i = 0; i < starPts.length; i += 1) {
        for (let j = i + 1; j < starPts.length; j += 1) {
          const dx = starPts[i][0] - starPts[j][0];
          const dy = starPts[i][1] - starPts[j][1];
          const d = Math.hypot(dx, dy);
          if (d < linkDist) {
            const op = ((1 - d / linkDist) * 0.16).toFixed(3);
            ctx.beginPath();
            ctx.moveTo(starPts[i][0], starPts[i][1]);
            ctx.lineTo(starPts[j][0], starPts[j][1]);
            ctx.strokeStyle = `rgba(186, 230, 253, ${op})`;
            ctx.stroke();
          }
        }
      }

      // Shooting light glint streak every few seconds
      const streakPhase = (t * 0.45) % 1;
      if (streakPhase < 0.34) {
        const prog = streakPhase / 0.34;
        const sx = width * (0.1 + prog * 0.85);
        const sy = height * (0.14 + prog * 0.42);
        const tail = Math.min(90, width * 0.18);
        const streakGrad = ctx.createLinearGradient(sx - tail, sy - tail * 0.35, sx, sy);
        streakGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        streakGrad.addColorStop(1, 'rgba(255, 255, 255, 0.55)');
        ctx.beginPath();
        ctx.moveTo(sx - tail, sy - tail * 0.35);
        ctx.lineTo(sx, sy);
        ctx.strokeStyle = streakGrad;
        ctx.lineWidth = 1.6;
        ctx.stroke();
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
            ? 'linear-gradient(135deg, #05070d 0%, #0a0f1c 45%, #080b14 100%)'
            : 'linear-gradient(180deg, #ffffff 0%, #fcfcfd 55%, #ffffff 100%)',
        }}
      >
        {/* Subtle ambient orbs — pure white/pearl in Light Mode, obsidian-gold in Dark Mode */}
        <div
          className="ambient-orb-1 absolute -top-36 -left-24 w-[56vmax] h-[56vmax] rounded-full opacity-90"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(245, 158, 11, 0.12) 0%, rgba(56, 189, 248, 0.07) 44%, rgba(5, 7, 13, 0) 70%)'
              : 'radial-gradient(circle, rgba(241, 245, 249, 0.55) 0%, rgba(248, 250, 252, 0.22) 45%, rgba(255, 255, 255, 0) 70%)',
          }}
        />
        <div
          className="ambient-orb-2 absolute -top-20 -right-28 w-[54vmax] h-[54vmax] rounded-full opacity-85"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(148, 163, 184, 0.12) 0%, rgba(251, 191, 36, 0.08) 46%, rgba(5, 7, 13, 0) 72%)'
              : 'radial-gradient(circle, rgba(254, 243, 199, 0.24) 0%, rgba(248, 250, 252, 0.14) 46%, rgba(255, 255, 255, 0) 72%)',
          }}
        />
        <div
          className="ambient-orb-3 absolute -bottom-36 left-[12%] w-[58vmax] h-[58vmax] rounded-full opacity-80"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(99, 102, 241, 0.12) 0%, rgba(15, 23, 42, 0.05) 45%, rgba(5, 7, 13, 0) 72%)'
              : 'radial-gradient(circle, rgba(241, 245, 249, 0.50) 0%, rgba(255, 255, 255, 0.15) 45%, rgba(255, 255, 255, 0) 72%)',
          }}
        />
        <div
          className="ambient-orb-white absolute top-[12%] left-[18%] w-[64vmax] h-[64vmax] rounded-full"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(255, 255, 255, 0.04) 0%, rgba(15, 23, 42, 0) 70%)'
              : 'radial-gradient(circle, rgba(255, 255, 255, 0.98) 0%, rgba(255, 255, 255, 0.65) 40%, rgba(255, 255, 255, 0) 70%)',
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
