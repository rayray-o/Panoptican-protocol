"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

type FakeWindow = {
  id: number;
  x: number; // percentage
  y: number; // percentage
  w: number;
  h: number;
  delay: number;
  glyph: string;
  driftX: number;
  driftY: number;
};

type Props = {
  onAllClosed: () => void;
  onChoice: (choiceLabel: string) => void;
};

/**
 * PopupMosaic
 * -----------
 * Simulates the classic "runaway popup" horror-web trope entirely with
 * in-page floating <div>s — never real window.open() calls. Real unclosable
 * popups are (a) blocked by every modern browser's popup blocker, meaning
 * the effect wouldn't even fire for most players, and (b) associated with
 * malware/scareware sites in a way that would get this project flagged and
 * would also just trap a real, possibly anxious person in a way that isn't
 * fun or artful, it's just a broken page. This version gets the same
 * visual payoff — dozens of small windows drifting and clustering into a
 * distorted face shape — while every single window, and the whole
 * sequence, can be dismissed at any time: click any X, press Escape, or
 * use the always-visible "End sequence" control.
 *
 * The "impossible ethical choice" lives in two of the windows, which carry
 * a real forced-choice prompt (both options are uncomfortable on purpose —
 * that's the design brief — but neither is a real depiction of harm, and
 * choosing either one simply continues the narrative).
 */
export default function PopupMosaic({ onAllClosed, onChoice }: Props) {
  const windows = useMemo<FakeWindow[]>(() => {
    const glyphs = ["◼", "◻", "▲", "●", "◆", "✕", "○", "▪"];
    return Array.from({ length: 22 }, (_, i) => {
      // arrange loosely into a face-mosaic distribution: two eye clusters,
      // a nose column, a mouth arc
      const zone = i % 5;
      let x = 50;
      let y = 50;
      if (zone === 0) {
        x = 30 + Math.random() * 10;
        y = 28 + Math.random() * 10;
      } else if (zone === 1) {
        x = 60 + Math.random() * 10;
        y = 28 + Math.random() * 10;
      } else if (zone === 2) {
        x = 45 + Math.random() * 10;
        y = 45 + Math.random() * 10;
      } else if (zone === 3) {
        x = 35 + Math.random() * 30;
        y = 62 + Math.random() * 10;
      } else {
        x = 10 + Math.random() * 80;
        y = 10 + Math.random() * 80;
      }
      return {
        id: i,
        x,
        y,
        w: 90 + Math.random() * 70,
        h: 60 + Math.random() * 50,
        delay: i * 90,
        glyph: glyphs[i % glyphs.length],
        driftX: (Math.random() - 0.5) * 6,
        driftY: (Math.random() - 0.5) * 6,
      };
    });
  }, []);

  const [openIds, setOpenIds] = useState<Set<number>>(
    () => new Set(windows.map((w) => w.id))
  );
  const [showChoice, setShowChoice] = useState(false);
  const [choiceMade, setChoiceMade] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowChoice(true), 2600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (openIds.size === 0 && choiceMade) {
      const t = setTimeout(onAllClosed, 500);
      return () => clearTimeout(t);
    }
  }, [openIds, choiceMade, onAllClosed]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenIds(new Set());
        if (!choiceMade) setChoiceMade(true);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [choiceMade]);

  function closeWindow(id: number) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function closeAll() {
    setOpenIds(new Set());
    if (!choiceMade) setChoiceMade(true);
  }

  function handleChoice(label: string) {
    setChoiceMade(true);
    onChoice(label);
    // choosing sweeps the mosaic away rapidly, like the "face" reacting
    let ids = Array.from(openIds);
    let i = 0;
    const interval = setInterval(() => {
      if (i >= ids.length) {
        clearInterval(interval);
        return;
      }
      closeWindow(ids[i]);
      i++;
    }, 40);
  }

  return (
    <div className="fixed inset-0 z-[9970] overflow-hidden bg-black/95">
      <button
        onClick={closeAll}
        className="absolute right-4 top-4 z-[9999] rounded border border-bone/30 bg-black/70 px-3 py-1.5 text-[10px] uppercase tracking-widest text-bone/70 backdrop-blur transition hover:border-bone hover:text-bone"
      >
        End sequence (Esc)
      </button>

      <AnimatePresence>
        {windows
          .filter((w) => openIds.has(w.id))
          .map((w) => (
            <motion.div
              key={w.id}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{
                opacity: 1,
                scale: 1,
                x: [0, w.driftX * 4, -w.driftX * 4, 0],
                y: [0, w.driftY * 4, -w.driftY * 4, 0],
              }}
              exit={{ opacity: 0, scale: 0.4 }}
              transition={{
                opacity: { delay: w.delay / 1000, duration: 0.3 },
                scale: { delay: w.delay / 1000, duration: 0.3 },
                x: { duration: 4 + Math.random() * 3, repeat: Infinity, ease: "easeInOut" },
                y: { duration: 4 + Math.random() * 3, repeat: Infinity, ease: "easeInOut" },
              }}
              style={{
                position: "absolute",
                left: `${w.x}%`,
                top: `${w.y}%`,
                width: w.w,
                height: w.h,
              }}
              className="flex flex-col overflow-hidden rounded-sm border border-bone/25 bg-black shadow-[0_0_30px_rgba(255,255,255,0.05)]"
            >
              <div className="flex items-center justify-between border-b border-bone/15 bg-white/5 px-2 py-1">
                <span className="text-[9px] text-ash">observer.exe</span>
                <button
                  onClick={() => closeWindow(w.id)}
                  aria-label="Close window"
                  className="rounded p-0.5 hover:bg-bone/20"
                >
                  <X className="h-2.5 w-2.5 text-ash" />
                </button>
              </div>
              <div className="flex flex-1 items-center justify-center text-2xl text-bone/50">
                {w.glyph}
              </div>
            </motion.div>
          ))}
      </AnimatePresence>

      <AnimatePresence>
        {showChoice && !choiceMade && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute bottom-10 left-1/2 z-[9995] w-[92vw] max-w-lg -translate-x-1/2 rounded border border-bone/30 bg-black p-6 text-center"
          >
            <p className="mb-5 text-sm leading-relaxed text-bone/90">
              The windows won&apos;t stop opening on their own. Every choice from
              here forward is uncomfortable — that&apos;s deliberate. Pick one:
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                onClick={() => handleChoice("Watch")}
                className="rounded border border-bone/50 px-5 py-2 text-xs uppercase tracking-widest text-bone transition hover:bg-bone hover:text-black"
              >
                Keep watching
              </button>
              <button
                onClick={() => handleChoice("Look away")}
                className="rounded border border-bone/50 px-5 py-2 text-xs uppercase tracking-widest text-bone transition hover:bg-bone hover:text-black"
              >
                Look away
              </button>
            </div>
            <p className="mt-4 text-[10px] text-ash">
              Neither answer is wrong. Both continue the story.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
