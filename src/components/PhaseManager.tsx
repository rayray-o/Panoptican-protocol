"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Volume2, VolumeX } from "lucide-react";
import AudioManager, { AudioHandle } from "./AudioManager";
import FakeCrash from "./FakeCrash";
import PopupMosaic from "./PopupMosaic";
import BiometricScanner from "./BiometricScanner";
import CanvasInk from "./CanvasInk";
import { ARCHIVE_ENTRIES, INTERROGATION_LINES } from "@/lib/archiveData";

type Phase =
  | "intro"
  | "crash"
  | "archives"
  | "complicity"
  | "mirror"
  | "revelation"
  | "end";

type SessionMetrics = {
  startedAt: number;
  choiceMade: string | null;
  maxStressObserved: number;
  stressSpikeCount: number;
  stillnessAchieved: boolean;
  cameraUsed: boolean;
  timeInMirrorMs: number;
};

const REVELATION_TEXT =
  "We forced you to stare into the abyss so you would remember how precious the shore is. The world behind your screen made you numb. We had to build a monster out of code just to wake your sleeping spirit. Look how fast your heart beat. Look how desperately you tried to escape. You do not want to die. You love this fragile, terrifying gift of existence. The terror was never in the machine; it was the beautiful, violent awakening of your own soul recognizing its mortality. Go outside. Breathe. Heal. Your life is an unwritten stroke of the brush.";

export default function PhaseManager() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [audioReady, setAudioReady] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [archiveIndex, setArchiveIndex] = useState(0);
  const [interrogationIndex, setInterrogationIndex] = useState(0);
  const [glitchActive, setGlitchActive] = useState(false);
  const [inkComplete, setInkComplete] = useState(false);
  const [typedText, setTypedText] = useState("");

  const audioRef = useRef<AudioHandle>(null);
  const metricsRef = useRef<SessionMetrics>({
    startedAt: Date.now(),
    choiceMade: null,
    maxStressObserved: 0,
    stressSpikeCount: 0,
    stillnessAchieved: false,
    cameraUsed: false,
    timeInMirrorMs: 0,
  });
  const mirrorEnterTimeRef = useRef<number | null>(null);

  // ---------- entry: user gesture required to start audio (browser autoplay policy) ----------
  const beginExperience = useCallback(async () => {
    await audioRef.current?.start();
    setAudioReady(true);
    audioRef.current?.triggerStinger();
    setPhase("crash");
  }, []);

  const toggleMute = useCallback(() => {
    setAudioMuted((m) => {
      const next = !m;
      if (next) {
        audioRef.current?.setIntensity(0);
      }
      return next;
    });
  }, []);

  // ---------- Phase 1b: archive auto-advance ----------
  useEffect(() => {
    if (phase !== "archives") return;
    const t = setInterval(() => {
      setArchiveIndex((i) => {
        if (i >= ARCHIVE_ENTRIES.length - 1) {
          clearInterval(t);
          window.setTimeout(() => setPhase("complicity"), 1800);
          return i;
        }
        return i + 1;
      });
    }, 2600);
    const interrogationTimer = setInterval(() => {
      setInterrogationIndex((i) => (i + 1) % INTERROGATION_LINES.length);
    }, 3400);
    return () => {
      clearInterval(t);
      clearInterval(interrogationTimer);
    };
  }, [phase]);

  // ---------- Phase 3: track mirror dwell time ----------
  useEffect(() => {
    if (phase === "mirror") {
      mirrorEnterTimeRef.current = Date.now();
    } else if (mirrorEnterTimeRef.current) {
      metricsRef.current.timeInMirrorMs += Date.now() - mirrorEnterTimeRef.current;
      mirrorEnterTimeRef.current = null;
    }
  }, [phase]);

  // ---------- Phase 4: typewriter reveal ----------
  useEffect(() => {
    if (phase !== "revelation" || !inkComplete) return;
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setTypedText(REVELATION_TEXT.slice(0, i));
      if (i >= REVELATION_TEXT.length) clearInterval(interval);
    }, 32);
    return () => clearInterval(interval);
  }, [phase, inkComplete]);

  const handleStressSpike = useCallback((level: number) => {
    metricsRef.current.stressSpikeCount += 1;
    metricsRef.current.maxStressObserved = Math.max(
      metricsRef.current.maxStressObserved,
      level
    );
    setGlitchActive(true);
    audioRef.current?.setIntensity(Math.min(1, level * 2));
    window.setTimeout(() => setGlitchActive(false), 250);
  }, []);

  const handleStillness = useCallback(() => {
    metricsRef.current.stillnessAchieved = true;
    audioRef.current?.crossfadeToRain(3.5);
    setPhase("revelation");
  }, []);

  const handlePopupChoice = useCallback((choice: string) => {
    metricsRef.current.choiceMade = choice;
  }, []);

  const handlePopupsClosed = useCallback(() => {
    setPhase("mirror");
  }, []);

  function handleDownloadSession() {
    const m = metricsRef.current;
    const durationSec = Math.round((Date.now() - m.startedAt) / 1000);
    const lines = [
      "THE PANOPTICON PROTOCOL — SESSION RECORD",
      "==========================================",
      "",
      `Session length: ${durationSec} seconds`,
      `Choice made under pressure: ${m.choiceMade ?? "none recorded"}`,
      `Stress spikes detected: ${m.stressSpikeCount}`,
      `Peak stress index: ${(m.maxStressObserved * 100).toFixed(1)}%`,
      `Time spent facing the mirror: ${(m.timeInMirrorMs / 1000).toFixed(1)}s`,
      `Stillness achieved: ${m.stillnessAchieved ? "yes" : "no"}`,
      "",
      "----------------------------------------",
      "",
      REVELATION_TEXT,
      "",
      "----------------------------------------",
      "",
      "This file is yours. Nothing about this session was uploaded,",
      "transmitted, or stored anywhere but this browser tab, which is",
      "about to close.",
      "",
      "Your life is an unwritten stroke of the brush.",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Your_Unwritten_Stroke.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const showGlitchLayer = phase === "archives" || phase === "complicity";

  return (
    <div className="relative h-full w-full">
      <AudioManager ref={audioRef} onReadyChange={setAudioReady} />

      {/* ambient overlays, present through the horror phases only */}
      {phase !== "intro" && phase !== "revelation" && phase !== "end" && (
        <>
          <div className="crt-overlay" />
          <div className="scan-sweep" />
          <div className="noise" />
        </>
      )}

      {audioReady && phase !== "intro" && (
        <button
          onClick={toggleMute}
          className="fixed right-4 top-4 z-[9998] rounded-full border border-bone/20 bg-black/60 p-2 text-bone/60 backdrop-blur transition hover:text-bone"
          aria-label={audioMuted ? "Unmute" : "Mute"}
        >
          {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      )}

      <AnimatePresence mode="wait">
        {phase === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex h-full w-full flex-col items-center justify-center bg-black px-6 text-center"
          >
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.8 }}
              className="mb-4 text-2xl font-light tracking-[0.3em] text-bone sm:text-3xl"
            >
              THE PANOPTICON PROTOCOL
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9, duration: 0.8 }}
              className="mb-2 max-w-md text-xs leading-relaxed text-ash"
            >
              This experience uses sound, simulated system failures, and — if
              you allow it later — your camera. It is intense by design and
              ends somewhere gentle. You can leave at any time by closing
              this tab.
            </motion.p>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.3, duration: 0.8 }}
              className="mb-10 max-w-md text-[11px] text-ash/70"
            >
              Turn your volume on.
            </motion.p>
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.7, duration: 0.8 }}
              onClick={beginExperience}
              className="animate-breathe rounded-full border border-bone px-8 py-3 text-xs uppercase tracking-[0.3em] text-bone transition hover:bg-bone hover:text-black"
            >
              Begin
            </motion.button>
          </motion.div>
        )}

        {phase === "crash" && (
          <motion.div key="crash" className="absolute inset-0">
            <FakeCrash onComplete={() => setPhase("archives")} />
          </motion.div>
        )}

        {phase === "archives" && (
          <motion.div
            key="archives"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`absolute inset-0 flex flex-col bg-black px-6 py-10 sm:px-16 ${
              showGlitchLayer && glitchActive ? "screen-glitch" : ""
            }`}
          >
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
              <p className="mb-1 text-[10px] uppercase tracking-[0.3em] text-ash">
                Restricted Archive — Session {new Date().getFullYear()}
              </p>
              <div className="mb-8 h-px w-full bg-bone/15" />

              <AnimatePresence mode="wait">
                <motion.div
                  key={archiveIndex}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.4 }}
                  className="mb-10"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-3 text-[10px] uppercase tracking-widest text-ash">
                    <span>{ARCHIVE_ENTRIES[archiveIndex].id}</span>
                    <span className="text-bone/30">•</span>
                    <span>{ARCHIVE_ENTRIES[archiveIndex].classification}</span>
                    <span className="text-bone/30">•</span>
                    <span
                      className={
                        ARCHIVE_ENTRIES[archiveIndex].status === "TERMINATED"
                          ? "text-ash"
                          : "text-bone/70"
                      }
                    >
                      {ARCHIVE_ENTRIES[archiveIndex].status}
                    </span>
                  </div>
                  <h2 className="glitch-text mb-3 text-lg font-light tracking-wide sm:text-xl" data-text={ARCHIVE_ENTRIES[archiveIndex].designation}>
                    {ARCHIVE_ENTRIES[archiveIndex].designation}
                  </h2>
                  <p className="max-w-xl text-sm leading-relaxed text-bone/80">
                    {ARCHIVE_ENTRIES[archiveIndex].summary}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-auto border-t border-bone/10 pt-6">
                <p className="mb-1 text-[9px] uppercase tracking-[0.3em] text-ash">
                  Live interrogation feed
                </p>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={interrogationIndex}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="font-mono text-sm text-bone/60"
                  >
                    <span className="cursor-blink text-bone/40">&gt; </span>
                    {INTERROGATION_LINES[interrogationIndex]}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="mt-8 h-[2px] w-full bg-bone/10">
                <div
                  className="h-full bg-bone/60 transition-[width] duration-500"
                  style={{
                    width: `${((archiveIndex + 1) / ARCHIVE_ENTRIES.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          </motion.div>
        )}

        {phase === "complicity" && (
          <motion.div key="complicity" className="absolute inset-0">
            <PopupMosaic onAllClosed={handlePopupsClosed} onChoice={handlePopupChoice} />
          </motion.div>
        )}

        {phase === "mirror" && (
          <motion.div
            key="mirror"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0"
          >
            <BiometricScanner
              active
              onStressSpike={handleStressSpike}
              onStillnessAchieved={handleStillness}
              stillnessRequiredMs={4000}
            />
          </motion.div>
        )}

        {phase === "revelation" && (
          <motion.div
            key="revelation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 2 }}
            className="absolute inset-0 overflow-hidden bg-[#f4f1e8]"
          >
            <CanvasInk onStrokeComplete={() => setInkComplete(true)} />

            <AnimatePresence>
              {inkComplete && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 1.5, delay: 0.5 }}
                  className="absolute inset-x-0 bottom-0 flex justify-center px-6 pb-10 sm:pb-16"
                >
                  <div className="max-w-2xl rounded-sm bg-[#f4f1e8]/90 p-6 text-center backdrop-blur-sm">
                    <p className="min-h-[9rem] font-serif text-[15px] leading-loose text-[#1a1712] sm:text-base">
                      {typedText}
                      {typedText.length < REVELATION_TEXT.length && (
                        <span className="cursor-blink">▏</span>
                      )}
                    </p>
                    {typedText.length >= REVELATION_TEXT.length && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.8 }}
                        className="mt-8"
                      >
                        <button
                          onClick={handleDownloadSession}
                          className="mx-auto flex items-center gap-2 rounded border border-[#1a1712]/30 px-5 py-2.5 text-[11px] uppercase tracking-[0.2em] text-[#1a1712] transition hover:bg-[#1a1712] hover:text-[#f4f1e8]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download your session — Your_Unwritten_Stroke.txt
                        </button>
                        <button
                          onClick={() => {
                            audioRef.current?.killAll(2);
                            setPhase("end");
                          }}
                          className="mx-auto mt-4 block text-[10px] uppercase tracking-[0.2em] text-[#1a1712]/50 transition hover:text-[#1a1712]"
                        >
                          Close the experience
                        </button>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {phase === "end" && (
          <motion.div
            key="end"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex h-full w-full items-center justify-center bg-[#f4f1e8] px-6 text-center"
          >
            <p className="font-serif text-sm text-[#1a1712]/70">
              Go outside. The rest of this is yours.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
