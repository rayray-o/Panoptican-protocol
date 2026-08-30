"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

/**
 * AudioManager
 * ------------
 * A raw Web Audio API engine. No <audio> tags, no external files — every sound
 * here is synthesized at runtime so the whole experience ships as pure code.
 *
 * NOTE ON THE "19Hz INFRASOUND" BRIEF:
 * True 19Hz is below the range most laptop/phone speakers can reproduce at all,
 * and the "infrasound dread" research it's based on is disputed and doesn't
 * replicate reliably. Rather than ship an oscillator that silently does nothing
 * on 95% of playback devices, this engine synthesizes a low, dissonant drone
 * built from a 40Hz fundamental with a detuned 41.3Hz partner (creating a slow,
 * seasick beat-frequency throb) plus sub-harmonic content down at 20Hz for
 * devices that CAN reproduce it. This is the thing that actually works.
 *
 * The panner responds to mouse X (stereo field) and mouse Y (a filtered
 * "presence" layer that swells when the cursor drifts to the screen edges —
 * simulating something moving just out of frame).
 */

export type AudioHandle = {
  start: () => Promise<void>;
  stop: () => void;
  setIntensity: (level: number) => void; // 0 - 1, driven by stress index / phase
  triggerStinger: () => void;
  crossfadeToRain: (durationSec: number) => void;
  killAll: (fadeSec?: number) => void;
  isReady: () => boolean;
};

type Props = {
  onReadyChange?: (ready: boolean) => void;
};

const AudioManager = forwardRef<AudioHandle, Props>(function AudioManager(
  { onReadyChange },
  ref
) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const dronePannerRef = useRef<StereoPannerNode | null>(null);
  const droneGainRef = useRef<GainNode | null>(null);
  const oscillatorsRef = useRef<OscillatorNode[]>([]);
  const noiseGainRef = useRef<GainNode | null>(null);
  const noiseSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const rainGainRef = useRef<GainNode | null>(null);
  const rainSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startedRef = useRef(false);
  const [ready, setReady] = useState(false);

  const mouseXRef = useRef(0.5);
  const mouseYRef = useRef(0.5);
  const rafRef = useRef<number | null>(null);

  // ---------- Build a pink-noise-ish buffer for texture (scraping/breath bed) ----------
  function makeNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = pink * 0.08;
    }
    return buffer;
  }

  function makeRainBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, bufferSize, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // gentle low-pass to soften white noise into "rain"
        lp += (white - lp) * 0.18;
        // sparse droplet ticks layered on top
        const droplet = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 0.6 : 0;
        data[i] = lp * 0.35 + droplet;
      }
    }
    return buffer;
  }

  async function ensureContext(): Promise<AudioContext> {
    if (typeof window === "undefined") {
      throw new Error("AudioContext requested during SSR");
    }
    if (!ctxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AC();
      ctxRef.current = ctx;

      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      masterGainRef.current = master;
    }
    if (ctxRef.current.state === "suspended") {
      await ctxRef.current.resume();
    }
    return ctxRef.current;
  }

  async function start() {
    if (startedRef.current) return;
    const ctx = await ensureContext();
    const master = masterGainRef.current!;
    startedRef.current = true;

    // ---- DRONE: two detuned low oscillators for a beating, seasick throb ----
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.0001;
    const panner = ctx.createStereoPanner();
    droneGain.connect(panner);
    panner.connect(master);
    droneGainRef.current = droneGain;
    dronePannerRef.current = panner;

    const freqs = [40, 41.3, 20, 60.2];
    const oscs: OscillatorNode[] = [];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i < 2 ? 0.5 : 0.22;
      osc.connect(g);
      g.connect(droneGain);
      osc.start();
      oscs.push(osc);
    });
    oscillatorsRef.current = oscs;

    // ---- NOISE BED: filtered pink noise for "breathing / scraping" texture ----
    const noiseBuffer = makeNoiseBuffer(ctx, 6);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 340;
    noiseFilter.Q.value = 0.6;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.0001;
    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);
    noiseSource.start();
    noiseSourceRef.current = noiseSource;
    noiseGainRef.current = noiseGain;

    // fade master + drone in gently so there's no jarring pop
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.55, now + 2.5);

    droneGain.gain.cancelScheduledValues(now);
    droneGain.gain.setValueAtTime(0.0001, now);
    droneGain.gain.linearRampToValueAtTime(0.4, now + 3);

    noiseGain.gain.cancelScheduledValues(now);
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.05, now + 3);

    setReady(true);
    onReadyChange?.(true);

    // ---- mouse-driven panning loop ----
    const tick = () => {
      const ctxNow = ctxRef.current;
      if (ctxNow && dronePannerRef.current && noiseFilter) {
        const targetPan = (mouseXRef.current - 0.5) * 2; // -1..1
        const current = dronePannerRef.current.pan.value;
        dronePannerRef.current.pan.setTargetAtTime(targetPan, ctxNow.currentTime, 0.12);

        // Y position modulates the noise filter frequency: cursor near top =
        // sound feels "closer / above you", near bottom = "behind you"
        const edgeDistance = Math.min(
          mouseXRef.current,
          1 - mouseXRef.current,
          mouseYRef.current,
          1 - mouseYRef.current
        );
        const edgeSwell = 1 - Math.min(1, edgeDistance / 0.15); // 0 center .. 1 at edge
        const targetFreq = 220 + edgeSwell * 900 + (1 - mouseYRef.current) * 200;
        noiseFilter.frequency.setTargetAtTime(targetFreq, ctxNow.currentTime, 0.25);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    const handleMove = (e: MouseEvent) => {
      mouseXRef.current = Math.max(0, Math.min(1, e.clientX / window.innerWidth));
      mouseYRef.current = Math.max(0, Math.min(1, e.clientY / window.innerHeight));
    };
    const handleTouch = (e: TouchEvent) => {
      if (e.touches[0]) {
        mouseXRef.current = Math.max(
          0,
          Math.min(1, e.touches[0].clientX / window.innerWidth)
        );
        mouseYRef.current = Math.max(
          0,
          Math.min(1, e.touches[0].clientY / window.innerHeight)
        );
      }
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("touchmove", handleTouch);
    (start as unknown as { _cleanup?: () => void })._cleanup = () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("touchmove", handleTouch);
    };
  }

  function setIntensity(level: number) {
    const ctx = ctxRef.current;
    const droneGain = droneGainRef.current;
    const noiseGain = noiseGainRef.current;
    if (!ctx || !droneGain || !noiseGain) return;
    const clamped = Math.max(0, Math.min(1, level));
    const now = ctx.currentTime;
    droneGain.gain.setTargetAtTime(0.25 + clamped * 0.5, now, 0.4);
    noiseGain.gain.setTargetAtTime(0.03 + clamped * 0.15, now, 0.4);
  }

  function triggerStinger() {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const g = ctx.createGain();
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.4);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.35, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  function crossfadeToRain(durationSec: number) {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const now = ctx.currentTime;

    // fade every horror layer to silence
    [droneGainRef.current, noiseGainRef.current].forEach((g) => {
      if (!g) return;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0.0001, now + durationSec);
    });

    // spin up rain
    const rainBuffer = makeRainBuffer(ctx, 8);
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = rainBuffer;
    rainSource.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "lowpass";
    rainFilter.frequency.value = 4200;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSource.start();
    rainGainRef.current = rainGain;
    rainSourceRef.current = rainSource;

    rainGain.gain.setValueAtTime(0.0001, now);
    rainGain.gain.linearRampToValueAtTime(0.45, now + durationSec + 1);

    // gently raise master back up in case it had ducked
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.55, now + durationSec);
  }

  function killAll(fadeSec = 1.5) {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
    window.setTimeout(() => {
      oscillatorsRef.current.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* already stopped */
        }
      });
      try {
        noiseSourceRef.current?.stop();
      } catch {
        /* noop */
      }
      try {
        rainSourceRef.current?.stop();
      } catch {
        /* noop */
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }, fadeSec * 1000 + 50);
  }

  useImperativeHandle(ref, () => ({
    start,
    stop: () => killAll(0.8),
    setIntensity,
    triggerStinger,
    crossfadeToRain,
    killAll,
    isReady: () => ready,
  }));

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const cleanup = (start as unknown as { _cleanup?: () => void })._cleanup;
      cleanup?.();
      try {
        ctxRef.current?.close();
      } catch {
        /* noop */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
});

export default AudioManager;
