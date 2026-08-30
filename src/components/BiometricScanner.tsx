"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, ShieldOff, X } from "lucide-react";

type Props = {
  onStressSpike?: (level: number) => void;
  onStillnessAchieved?: () => void;
  stillnessRequiredMs?: number;
  active: boolean;
};

/**
 * BiometricScanner
 * -----------------
 * Renders the user's own webcam feed back at them in stark high-contrast
 * monochrome, and tracks frame-to-frame pixel differential as a crude
 * "motion index" — a stand-in for a stress signal. The more the person
 * moves (flinches, leans back, laughs, whatever), the higher the index
 * spikes, which the parent phase can use to drive glitch intensity.
 *
 * CONSENT: getUserMedia is never called automatically. This component
 * always opens on an explicit, legible gate — camera access is requested
 * only after a real click on "Allow", the purpose is stated in plain
 * language, and a visible, always-clickable "Stop / Skip" control exists
 * for the entire time the camera is live. Denying or stopping immediately
 * routes to a text-only fallback path so the experience never hard-blocks
 * on camera permission.
 */
export default function BiometricScanner({
  onStressSpike,
  onStillnessAchieved,
  stillnessRequiredMs = 4000,
  active,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const rafRef = useRef<number | null>(null);
  const stillSinceRef = useRef<number | null>(null);
  const achievedRef = useRef(false);

  const [consentState, setConsentState] = useState<
    "asking" | "granted" | "denied" | "skipped"
  >("asking");
  const [motionIndex, setMotionIndex] = useState(0);
  const [stillProgress, setStillProgress] = useState(0);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const cleanupStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => {
    return () => cleanupStream();
  }, [cleanupStream]);

  const requestCamera = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setPermissionError("Your browser does not expose camera access.");
      setConsentState("denied");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setConsentState("granted");
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : "Camera permission was not granted."
      );
      setConsentState("denied");
    }
  }, []);

  const stopCamera = useCallback(() => {
    cleanupStream();
    setConsentState("skipped");
  }, [cleanupStream]);

  // ---- render + motion-diff loop ----
  useEffect(() => {
    if (consentState !== "granted" || !active) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const W = 240;
    const H = 180;
    canvas.width = W;
    canvas.height = H;

    const loop = () => {
      if (video.readyState >= 2) {
        ctx.save();
        ctx.scale(-1, 1); // mirror, like a real mirror
        ctx.drawImage(video, -W, 0, W, H);
        ctx.restore();

        const frame = ctx.getImageData(0, 0, W, H);
        const data = frame.data;

        // high-contrast monochrome pass
        let sumMotion = 0;
        const prev = prevFrameRef.current;
        for (let i = 0; i < data.length; i += 4) {
          const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          const contrasted = gray > 118 ? 255 : gray < 70 ? 0 : (gray - 70) * (255 / 48);
          data[i] = contrasted;
          data[i + 1] = contrasted;
          data[i + 2] = contrasted;

          if (prev) {
            sumMotion += Math.abs(contrasted - prev[i]);
          }
        }
        ctx.putImageData(frame, 0, 0);
        prevFrameRef.current = new Uint8ClampedArray(data);

        const normalizedMotion = Math.min(1, sumMotion / (W * H * 40));
        setMotionIndex((m) => m * 0.7 + normalizedMotion * 0.3);
        if (normalizedMotion > 0.12) {
          onStressSpike?.(normalizedMotion);
        }

        // stillness tracking for the "staring contest" mechanic
        const STILL_THRESHOLD = 0.045;
        const now = performance.now();
        if (normalizedMotion < STILL_THRESHOLD) {
          if (stillSinceRef.current === null) stillSinceRef.current = now;
          const elapsed = now - stillSinceRef.current;
          setStillProgress(Math.min(1, elapsed / stillnessRequiredMs));
          if (elapsed >= stillnessRequiredMs && !achievedRef.current) {
            achievedRef.current = true;
            onStillnessAchieved?.();
          }
        } else {
          stillSinceRef.current = null;
          setStillProgress((p) => Math.max(0, p - 0.08));
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [consentState, active, onStressSpike, onStillnessAchieved, stillnessRequiredMs]);

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-[9980] flex items-center justify-center bg-black">
      <video ref={videoRef} className="hidden" playsInline muted />

      <AnimatePresence mode="wait">
        {consentState === "asking" && (
          <motion.div
            key="gate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mx-6 max-w-md rounded border border-bone/20 bg-black p-8 text-center"
          >
            <Eye className="mx-auto mb-4 h-8 w-8 text-bone/70" strokeWidth={1} />
            <h2 className="mb-3 text-sm uppercase tracking-[0.2em] text-bone/90">
              The Mirror wants your camera
            </h2>
            <p className="mb-6 text-xs leading-relaxed text-ash">
              This next sequence shows your own live camera feed back to you, in
              high contrast, so you can hold a staring contest with yourself.
              Nothing is recorded, uploaded, or stored — the feed exists only in
              this browser tab and stops the instant you leave. You can decline
              and continue with a text-only version instead.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                onClick={requestCamera}
                className="rounded border border-bone px-5 py-2 text-xs uppercase tracking-widest text-bone transition hover:bg-bone hover:text-black"
              >
                Allow camera
              </button>
              <button
                onClick={stopCamera}
                className="rounded border border-ash/40 px-5 py-2 text-xs uppercase tracking-widest text-ash transition hover:border-bone hover:text-bone"
              >
                Skip — text only
              </button>
            </div>
          </motion.div>
        )}

        {(consentState === "denied" || consentState === "skipped") && (
          <motion.div
            key="fallback"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mx-6 max-w-md text-center"
          >
            <ShieldOff className="mx-auto mb-4 h-8 w-8 text-bone/50" strokeWidth={1} />
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-bone/80">
              Proceeding without camera
            </p>
            {permissionError && (
              <p className="text-[11px] text-ash">{permissionError}</p>
            )}
            <p className="mt-4 text-[11px] text-ash">
              Close your eyes instead, for ten seconds, before continuing.
            </p>
          </motion.div>
        )}

        {consentState === "granted" && (
          <motion.div
            key="mirror"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative flex flex-col items-center"
          >
            <div className="mirror-vignette relative overflow-hidden rounded-sm border border-bone/10">
              <canvas
                ref={canvasRef}
                className="h-[60vh] w-auto max-w-[90vw]"
                style={{ imageRendering: "pixelated" }}
              />
              <div
                className="pointer-events-none absolute inset-0 mix-blend-difference"
                style={{ opacity: motionIndex * 0.5 }}
              />
            </div>

            <div className="mt-6 h-[2px] w-64 overflow-hidden bg-bone/10">
              <div
                className="h-full bg-bone transition-[width] duration-150 ease-linear"
                style={{ width: `${stillProgress * 100}%` }}
              />
            </div>
            <p className="mt-3 text-[10px] uppercase tracking-[0.3em] text-ash">
              Hold still to continue
            </p>

            <button
              onClick={stopCamera}
              className="mt-8 flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-ash/70 transition hover:text-bone"
            >
              <X className="h-3 w-3" /> Stop camera and skip
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
