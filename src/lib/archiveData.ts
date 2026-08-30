// All entries below are fictional constructs written for this piece —
// composite, invented case files in the visual language of a redacted
// government archive. No real names, real cases, or real people are
// referenced. This keeps Phase 1 unsettling without attaching horror
// framing to any real historical atrocity or identifiable person.

export type ArchiveEntry = {
  id: string;
  designation: string;
  classification: string;
  summary: string;
  status: "SEALED" | "ACTIVE" | "TERMINATED" | "UNKNOWN";
};

export const ARCHIVE_ENTRIES: ArchiveEntry[] = [
  {
    id: "OBS-001",
    designation: "SUBJECT ARRIVAL LOG",
    classification: "LEVEL 4 // EYES ONLY",
    summary:
      "Subject entered the observation chamber at 00:00:00 local. Baseline vitals nominal. Subject unaware of continuous monitoring protocol.",
    status: "ACTIVE",
  },
  {
    id: "OBS-002",
    designation: "BEHAVIORAL BASELINE",
    classification: "LEVEL 4 // EYES ONLY",
    summary:
      "Pre-stimulus behavior logged for comparison. Subject exhibits typical curiosity response, low guardedness. This will be used as our control state.",
    status: "SEALED",
  },
  {
    id: "OBS-003",
    designation: "STIMULUS CALIBRATION",
    classification: "LEVEL 5 // RESTRICTED",
    summary:
      "Environmental stressors calibrated to subject's device profile. Audio frequency table generated. Visual glitch thresholds set to trigger on elevated motion delta.",
    status: "ACTIVE",
  },
  {
    id: "OBS-004",
    designation: "PRIOR SUBJECT — CASE 0447",
    classification: "LEVEL 3 // ARCHIVED",
    summary:
      "Previous subject completed full protocol in 11 minutes 42 seconds. Exit interview quote (paraphrased): reported feeling 'more alive than I have in months.' File closed, no further action required.",
    status: "TERMINATED",
  },
  {
    id: "OBS-005",
    designation: "PROTOCOL RATIONALE",
    classification: "LEVEL 5 // RESTRICTED",
    summary:
      "The observation is not the point. The point is what the observation reveals when it ends: that the organism under study never stopped wanting to survive, connect, and return to warmth. This has held in every trial to date.",
    status: "UNKNOWN",
  },
  {
    id: "OBS-006",
    designation: "CURRENT SUBJECT STATUS",
    classification: "LEVEL 4 // EYES ONLY",
    summary:
      "You are reading this sentence right now. That means the calibration worked. Continue to the next chamber when ready.",
    status: "ACTIVE",
  },
];

export const INTERROGATION_LINES: string[] = [
  "State your name for the record.",
  "You don't have to answer that. Not yet.",
  "Do you know why you're here?",
  "Nobody does, at first.",
  "We're not going to hurt you. We're going to show you something true.",
  "Most subjects try to look away around this point. You haven't.",
  "That's interesting. Keep going.",
];
