"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";

type Props = {
  onComplete: () => void;
};

type Platform = "windows" | "mac" | "linux" | "unknown";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent.toLowerCase();
  const platform = (navigator.platform || "").toLowerCase();
  if (ua.includes("win") || platform.includes("win")) return "windows";
  if (ua.includes("mac") || platform.includes("mac")) return "mac";
  if (ua.includes("linux") || platform.includes("linux")) return "linux";
  return "unknown";
}

const STOP_CODE_OPTIONS = [
  "CRITICAL_PROCESS_DIED",
  "MEMORY_MANAGEMENT",
  "SYSTEM_THREAD_EXCEPTION_NOT_HANDLED",
  "IRQL_NOT_LESS_OR_EQUAL",
];

export default function FakeCrash({ onComplete }: Props) {
  const platform = useMemo(() => detectPlatform(), []);
  const stopCode = useMemo(
    () => STOP_CODE_OPTIONS[Math.floor(Math.random() * STOP_CODE_OPTIONS.length)],
    []
  );
  const [stage, setStage] = useState<"holding" | "melting" | "done">("holding");
  const [progress, setProgress] = useState(0);
  const [skipHint, setSkipHint] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => Math.min(100, p + Math.random() * 4 + 1));
    }, 90);
    const skipTimer = setTimeout(() => setSkipHint(true), 3500);
    const meltTimer = setTimeout(() => setStage("melting"), 5200);
    return () => {
      clearInterval(interval);
      clearTimeout(skipTimer);
      clearTimeout(meltTimer);
    };
  }, []);

  useEffect(() => {
    if (stage !== "melting") return;
    const t = setTimeout(() => {
      setStage("done");
      onComplete();
    }, 3600);
    return () => clearTimeout(t);
  }, [stage, onComplete]);

  function handleSkip() {
    setStage("melting");
  }

  return (
    <div
      className={`fixed inset-0 z-[9999] flex select-none flex-col justify-center overflow-hidden ${
        stage === "melting" ? "pointer-events-none" : ""
      }`}
      role="alert"
      aria-live="assertive"
    >
      <motion.div
        className={`h-full w-full ${stage === "melting" ? "text-melt" : ""}`}
        style={{
          background: platform === "mac" ? "#0a0a0a" : "#0033b3",
        }}
      >
        {platform === "mac" ? (
          <MacKernelPanic progress={progress} />
        ) : (
          <WindowsBSOD progress={progress} stopCode={stopCode} />
        )}
      </motion.div>

      {skipHint && stage === "holding" && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={handleSkip}
          className="absolute bottom-6 right-6 z-10 rounded border border-white/20 bg-black/40 px-4 py-2 text-[10px] uppercase tracking-widest text-white/60 backdrop-blur transition hover:text-white"
        >
          Press to continue
        </motion.button>
      )}
    </div>
  );
}

function WindowsBSOD({ progress, stopCode }: { progress: number; stopCode: string }) {
  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col justify-center px-8 font-sans text-white sm:px-16">
      <div className="mb-8 text-7xl font-light">:(</div>
      <p className="mb-4 max-w-xl text-sm leading-relaxed sm:text-base">
        Your PC ran into a problem and needs to restart. We&apos;re just
        collecting some error info, and then we&apos;ll restart for you.
      </p>
      <p className="mb-8 text-sm text-white/80">{Math.floor(progress)}% complete</p>
      <div className="mb-8 h-[3px] w-64 overflow-hidden bg-white/20">
        <div
          className="h-full bg-white/90 transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="text-xs text-white/70">
        For more information about this issue and possible fixes, visit
        https://www.windows.com/stopcode
      </p>
      <p className="mt-6 text-xs tracking-wide text-white/60">
        Stop code: {stopCode}
      </p>
      <p className="text-xs tracking-wide text-white/60">
        What failed: SESSION_OBSERVER.SYS
      </p>
    </div>
  );
}

function MacKernelPanic({ progress }: { progress: number }) {
  const lines = useMemo(
    () => [
      "panic(cpu 0 caller 0xffffff8a2c1b3d21): Kernel trap at 0xffffff801a2b3c00",
      "  \"observer_session_invalid : session context 0x0 reference held externally\"",
      "Backtrace (CPU 0), Frame : Return Address",
      "0xffffff912a5bfa10 : 0xffffff801912a4f3",
      "0xffffff912a5bfa60 : 0xffffff8019183a1e mach_kernel : _sleep + 0x21e",
      "0xffffff912a5bfab0 : 0xffffff8019140bf2 mach_kernel : _thread_call_delayed_timer + 0xa2",
      "0xffffff912a5bfb00 : 0xffffff80191fa221 mach_kernel : _observer_watch + 0x51",
      "",
      `Kernel Extensions in backtrace: com.local.session.observer(1.0)`,
      "",
      "BSD process name corresponding to current thread: kernel_task",
      "",
      "Mac OS version: 24D81",
      "Kernel version: Darwin Kernel Version 24.4.0",
      "Anonymous UUID: 84C3F1A2-0000-0000-0000-SESSION_ACTIVE",
    ],
    []
  );

  return (
    <div className="mx-auto h-full max-w-4xl overflow-hidden px-8 py-16 font-mono text-[13px] leading-relaxed text-white sm:px-16">
      <p className="mb-4 text-white/90">
        Your computer restarted because of a problem.
      </p>
      <div className="space-y-0.5 text-white/70">
        {lines.map((line, i) => (
          <p key={i} className="whitespace-pre">
            {line}
          </p>
        ))}
      </div>
      <p className="mt-6 text-white/50">{Math.floor(progress)}%</p>
    </div>
  );
}
