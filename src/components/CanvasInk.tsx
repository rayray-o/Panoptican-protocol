"use client";

import { useEffect, useRef } from "react";

type Props = {
  onStrokeComplete?: () => void;
};

/**
 * CanvasInk
 * ---------
 * Procedurally draws a sequence of sumi-e (ink-wash) brush strokes that
 * build, over about fourteen seconds, into the silhouette of a figure
 * standing in rain — the visual language Takehiko Inoue uses throughout
 * Vagabond's contemplative, wordless pages. No image assets: every stroke
 * is a hand-tuned bezier path rendered with pressure-simulated width and a
 * soft ink-bleed edge, layered on a rice-paper off-white canvas with a
 * gentle falling-rain particle field behind it.
 */
export default function CanvasInk({ onStrokeComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    // ---------- rice paper background ----------
    function paintPaper() {
      ctx!.fillStyle = "#f4f1e8";
      ctx!.fillRect(0, 0, width, height);
      // subtle fiber texture
      for (let i = 0; i < 400; i++) {
        ctx!.fillStyle = `rgba(190,180,150,${Math.random() * 0.04})`;
        const x = Math.random() * width;
        const y = Math.random() * height;
        ctx!.fillRect(x, y, Math.random() * 40, 1);
      }
    }
    paintPaper();

    // ---------- rain particle field ----------
    type Drop = { x: number; y: number; len: number; speed: number; opacity: number };
    const drops: Drop[] = Array.from({ length: 140 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      len: 14 + Math.random() * 22,
      speed: 6 + Math.random() * 6,
      opacity: 0.04 + Math.random() * 0.08,
    }));

    function drawRain() {
      ctx!.strokeStyle = "rgba(60,55,45,1)";
      drops.forEach((d) => {
        ctx!.globalAlpha = d.opacity;
        ctx!.beginPath();
        ctx!.moveTo(d.x, d.y);
        ctx!.lineTo(d.x - 2, d.y + d.len);
        ctx!.lineWidth = 1;
        ctx!.stroke();
        d.y += d.speed;
        d.x -= 0.4;
        if (d.y > height) {
          d.y = -20;
          d.x = Math.random() * width;
        }
      });
      ctx!.globalAlpha = 1;
    }

    // ---------- brush stroke primitive ----------
    // Simulates pressure by varying line width along the path and adding a
    // soft low-alpha "bleed" pass beneath the crisp stroke.
    type Point = { x: number; y: number; w: number };

    function drawBrushPath(points: Point[], color: string, progress: number) {
      if (points.length < 2) return;
      const count = Math.max(2, Math.floor(points.length * progress));
      const slice = points.slice(0, count);

      // bleed pass
      ctx!.save();
      ctx!.filter = "blur(3px)";
      ctx!.globalAlpha = 0.25;
      ctx!.strokeStyle = color;
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      for (let i = 1; i < slice.length; i++) {
        ctx!.lineWidth = slice[i].w * 1.6;
        ctx!.beginPath();
        ctx!.moveTo(slice[i - 1].x, slice[i - 1].y);
        ctx!.lineTo(slice[i].x, slice[i].y);
        ctx!.stroke();
      }
      ctx!.restore();

      // crisp pass
      ctx!.save();
      ctx!.globalAlpha = 0.92;
      ctx!.strokeStyle = color;
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      for (let i = 1; i < slice.length; i++) {
        ctx!.lineWidth = slice[i].w;
        ctx!.beginPath();
        ctx!.moveTo(slice[i - 1].x, slice[i - 1].y);
        ctx!.lineTo(slice[i].x, slice[i].y);
        ctx!.stroke();
      }
      ctx!.restore();
    }

    function bezierPoints(
      p0: [number, number],
      p1: [number, number],
      p2: [number, number],
      p3: [number, number],
      widthStart: number,
      widthEnd: number,
      steps: number
    ): Point[] {
      const pts: Point[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x =
          mt * mt * mt * p0[0] +
          3 * mt * mt * t * p1[0] +
          3 * mt * t * t * p2[0] +
          t * t * t * p3[0];
        const y =
          mt * mt * mt * p0[1] +
          3 * mt * mt * t * p1[1] +
          3 * mt * t * t * p2[1] +
          t * t * t * p3[1];
        // width follows a pressure curve: thin-thick-thin, like a real brush
        const pressure = Math.sin(Math.PI * t) ** 0.6;
        const w = widthStart + (widthEnd - widthStart) * t;
        pts.push({ x, y, w: Math.max(0.6, w * (0.35 + pressure)) });
      }
      return pts;
    }

    // ---------- compose the figure from strokes ----------
    const cx = width * 0.5;
    const cy = height * 0.58;
    const scale = Math.min(width, height) / 700;

    const strokeDefs = [
      // ground line / horizon
      {
        pts: bezierPoints(
          [cx - 260 * scale, cy + 140 * scale],
          [cx - 80 * scale, cy + 150 * scale],
          [cx + 100 * scale, cy + 130 * scale],
          [cx + 280 * scale, cy + 148 * scale],
          6,
          2,
          40
        ),
        delay: 0,
        duration: 1400,
      },
      // spine / back — the long confident stroke
      {
        pts: bezierPoints(
          [cx - 6 * scale, cy - 150 * scale],
          [cx - 26 * scale, cy - 60 * scale],
          [cx - 10 * scale, cy + 20 * scale],
          [cx - 4 * scale, cy + 90 * scale],
          10,
          4,
          50
        ),
        delay: 900,
        duration: 1600,
      },
      // shoulder / far arm sweep
      {
        pts: bezierPoints(
          [cx - 4 * scale, cy - 118 * scale],
          [cx - 60 * scale, cy - 90 * scale],
          [cx - 78 * scale, cy - 20 * scale],
          [cx - 70 * scale, cy + 40 * scale],
          8,
          2,
          36
        ),
        delay: 2200,
        duration: 1100,
      },
      // near arm, hanging with quiet weight
      {
        pts: bezierPoints(
          [cx + 4 * scale, cy - 110 * scale],
          [cx + 34 * scale, cy - 70 * scale],
          [cx + 40 * scale, cy - 10 * scale],
          [cx + 36 * scale, cy + 60 * scale],
          7,
          2,
          36
        ),
        delay: 3000,
        duration: 1100,
      },
      // head — small deliberate oval built from two arcs
      {
        pts: bezierPoints(
          [cx - 20 * scale, cy - 160 * scale],
          [cx - 22 * scale, cy - 195 * scale],
          [cx + 18 * scale, cy - 196 * scale],
          [cx + 18 * scale, cy - 162 * scale],
          6,
          6,
          24
        ),
        delay: 4000,
        duration: 700,
      },
      {
        pts: bezierPoints(
          [cx + 18 * scale, cy - 162 * scale],
          [cx + 22 * scale, cy - 132 * scale],
          [cx - 18 * scale, cy - 130 * scale],
          [cx - 20 * scale, cy - 160 * scale],
          6,
          6,
          24
        ),
        delay: 4600,
        duration: 700,
      },
      // legs, two grounded strokes
      {
        pts: bezierPoints(
          [cx - 8 * scale, cy + 85 * scale],
          [cx - 24 * scale, cy + 120 * scale],
          [cx - 20 * scale, cy + 150 * scale],
          [cx - 16 * scale, cy + 170 * scale],
          8,
          3,
          30
        ),
        delay: 5400,
        duration: 900,
      },
      {
        pts: bezierPoints(
          [cx + 2 * scale, cy + 85 * scale],
          [cx + 18 * scale, cy + 122 * scale],
          [cx + 14 * scale, cy + 150 * scale],
          [cx + 10 * scale, cy + 172 * scale],
          8,
          3,
          30
        ),
        delay: 6100,
        duration: 900,
      },
      // distant reeds / grass gestures, three quick flicks
      {
        pts: bezierPoints(
          [cx - 220 * scale, cy + 130 * scale],
          [cx - 210 * scale, cy + 60 * scale],
          [cx - 200 * scale, cy + 40 * scale],
          [cx - 195 * scale, cy + 10 * scale],
          4,
          0.6,
          20
        ),
        delay: 7000,
        duration: 700,
      },
      {
        pts: bezierPoints(
          [cx + 210 * scale, cy + 135 * scale],
          [cx + 220 * scale, cy + 70 * scale],
          [cx + 228 * scale, cy + 30 * scale],
          [cx + 236 * scale, cy - 4 * scale],
          4,
          0.6,
          20
        ),
        delay: 7500,
        duration: 700,
      },
      {
        pts: bezierPoints(
          [cx + 180 * scale, cy + 138 * scale],
          [cx + 178 * scale, cy + 90 * scale],
          [cx + 172 * scale, cy + 60 * scale],
          [cx + 168 * scale, cy + 30 * scale],
          3,
          0.5,
          16
        ),
        delay: 8000,
        duration: 600,
      },
    ];

    const totalDuration =
      Math.max(...strokeDefs.map((s) => s.delay + s.duration)) + 400;

    let startTime: number | null = null;

    function frame(ts: number) {
      if (startTime === null) startTime = ts;
      const elapsed = ts - startTime;

      paintPaper();
      drawRain();

      strokeDefs.forEach((s) => {
        const local = elapsed - s.delay;
        if (local <= 0) return;
        const progress = Math.min(1, local / s.duration);
        drawBrushPath(s.pts, "rgba(20,18,15,0.85)", progress);
      });

      if (elapsed < totalDuration + 3000) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        onStrokeComplete?.();
        // keep gently animating rain forever after completion
        const idle = () => {
          paintPaper();
          drawRain();
          strokeDefs.forEach((s) => drawBrushPath(s.pts, "rgba(20,18,15,0.85)", 1));
          rafRef.current = requestAnimationFrame(idle);
        };
        rafRef.current = requestAnimationFrame(idle);
      }
    }
    rafRef.current = requestAnimationFrame(frame);

    return () => {
      window.removeEventListener("resize", resize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="ink-fade-in absolute inset-0 h-full w-full"
      aria-label="A slowly forming ink-wash painting of a figure standing in the rain"
    />
  );
}
