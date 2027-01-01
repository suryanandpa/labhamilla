/**
 * Oscillation Rig coaching scripts (plain-string Chayakada voice — single permanent
 * voice) and 6-frame Watch How choreography for both benches.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';

export const SPRING_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'osc-sp-zero',
    targetId: 'osc-zero-input',
    text: 'Aadyam *resting pointer* ezhuthu — hanger maatraamaai scale-il pointer noki nokku. Clean bench-il 20.00 cm aanu; ithu thanne ella extension-ude zero reference!',
    clue: 'Extension ezhuthunnathu resting position ninnu aanu — hanger-ude stretch already_inside-aayirikkunnu.',
    completion: { type: 'manual' },
  },
  {
    id: 'osc-sp-verify',
    targetId: 'osc-verify-options',
    text: 'Correct arrangement tap cheyyu — spring *rigid support*-il ninnu *vertical*, hanger keezhe, metre scale pointer-ude *aayikkondu* nirthi!',
    clue: 'Scale pointer-ude collecting-aayi nirthaanu — allenkil reading parallax-il maayum.',
    mistakes: {
      wrong_arrangement:
        'Spring vertical + scale pointer-ude aayikkondu — aa diagram aanu correct one.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'osc-sp-load',
    targetId: 'osc-sp-load-dial',
    text: 'Chip 1 — *50 g* set cheyyu. Pointer keezhe pokunnundu nokku; extension = reading − resting.',
    clue: 'Practice set-il 50 g → pointer 21.00 cm — extension 1.00 cm.',
    completion: { type: 'manual' },
  },
  {
    id: 'osc-sp-eye',
    targetId: 'osc-eye-slider',
    text: 'Eye *level* aakku — slider zero-il nirthu pinne pointer reading vaayikku.',
    clue: 'Eye high/low aanel apparent reading shift aakum — level-il mathram exact value.',
    completion: { type: 'manual' },
  },
  {
    id: 'osc-sp-time',
    targetId: 'osc-stopwatch-start',
    text: 'Pinne *Release & Time* — pull cheythu vidu, gate 10 oscillations-il freeze aayappol display vaayichu row log cheyyu: load, extension, time10, pinne *T = time10/10*.',
    clue: 'Full to-and-fro swing = ONE oscillation. Practice chip 1: gate 2.01 s-il nirthum.',
    mistakes: {
      wrong_reading:
        'Gate freeze aayittil matram display vaayikku — early stop aanel timing thappi.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'osc-sp-rows',
    targetId: 'osc-log-btn',
    text: 'Aaru chips-um — 50, 100, 150, 200, 250, 300 g. Ellaa rows-um log cheyyu, T column-um nirakku!',
    clue: "Load koodumbol extension *directly proportional* — aa straight line thanne Hooke's law.",
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'osc-sp-calc',
    targetId: 'osc-results',
    text: 'Graph-il *slope* (g per cm) — k = *0.98 × slope* N/m. Pinne k = *4π²m/T²* rows-il ninnu mean cheyyu — randu k values *compare* cheyyu, pinne *Submit* adi!',
    clue: 'Practice set: slope 50 g/cm → k = 49.0 N/m; k_osc ≈ 48.95 N/m — match!',
    completion: { type: 'manual' },
  },
];

export const PENDULUM_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'osc-pd-zero',
    targetId: 'osc-zero-input',
    text: 'Stopwatch *zero check* — Reset adichu 0.00 s confirm cheyyu, pinne entry type cheyyu.',
    completion: { type: 'manual' },
  },
  {
    id: 'osc-pd-verify',
    targetId: 'osc-verify-options',
    text: 'Arrangement tap cheyyu — clamp stand-il thread, bob keezhe, metre scale thread-ude koode, L *bob-ude centre* vare!',
    clue: 'Effective length = suspension point → bob centre. Bob-ude top allenenkil alla.',
    mistakes: {
      wrong_arrangement:
        'L bob-ude centre vare aanu — top/bottom allenkil T² line thirichi varilla.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'osc-pd-set-l',
    targetId: 'osc-pd-length-dial',
    text: 'Chip 1 — L = *70.0 cm* set cheyyu; scale-il bob centre-ude position nokku (eye level-il).',
    clue: 'Thread length + bob radius aanu L — dial-il direct set cheyyaam.',
    completion: { type: 'manual' },
  },
  {
    id: 'osc-pd-displace',
    targetId: 'osc-pd-amplitude-dial',
    text: 'Bob-ine *konjam* maatti pidichu vidu — protractor-il *10°-il cherthu* nokku!',
    clue: 'Amplitude valuthaayal formula thirichi varilla — small angle thanne SHM.',
    mistakes: {
      wrong_reading:
        'Angle kooduthaal period formula-il effect undu — 10°-il cherthu release cheyyu.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'osc-pd-time',
    targetId: 'osc-stopwatch-start',
    text: '*Release & Time* adi — gate 10-il freeze aayappol display vaayichu log cheyyu: L, time10, *T = time10/10*, pinne *T² = T × T*.',
    clue: 'Chip 1: L = 70.0 cm → time10 ≈ 16.79 s, T ≈ 1.679 s, T² ≈ 2.82 s².',
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'osc-pd-rows',
    targetId: 'osc-log-btn',
    text: 'Aaru lengths-um — 70 theeyil 120 vare. T² column calculate cheythu nirakku!',
    clue: 'L koodumbol T² *linear*-aayi koodum — straight line, origin-vayaakku.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'osc-pd-calc',
    targetId: 'osc-results',
    text: 'Graph-il *slope* nokku — L *metre*-ilekku convert cheythappol! Pinne *g = 4π² / slope* — Submit adi, full marks!',
    clue: 'Practice set: slope ≈ 4.03 s²/m → g = 39.48/4.03 ≈ 9.8 m/s².',
    completion: { type: 'manual' },
  },
];

export type StopwatchPhase = 'idle' | 'running' | 'frozen';

export interface SpringDemoFrame {
  chip: number;
  loadG: number;
  stopwatch: StopwatchPhase;
  frozenTime10S?: number;
  caption: string;
}

export const SPRING_DEMO_FRAMES: readonly SpringDemoFrame[] = [
  {
    chip: 1,
    loadG: 50,
    stopwatch: 'idle',
    caption:
      'Hang the hanger alone and note the resting pointer at 20.00 cm — every extension is measured from here.',
  },
  {
    chip: 1,
    loadG: 50,
    stopwatch: 'idle',
    caption:
      'Add the first 50 g slot: the pointer settles at 21.00 cm, so the extension is 21.00 − 20.00 = 1.00 cm. Keep the eye level with the pointer.',
  },
  {
    chip: 1,
    loadG: 50,
    stopwatch: 'frozen',
    frozenTime10S: 2.01,
    caption:
      'Release and time: after ten complete to-and-fro swings the gate freezes the watch at 2.01 s — read it, divide by 10 and log T = 0.201 s.',
  },
  {
    chip: 3,
    loadG: 150,
    stopwatch: 'frozen',
    frozenTime10S: 3.48,
    caption:
      'Chip 3 at 150 g: the pointer reads 23.00 cm (extension 3.00 cm) and the gate reads 3.48 s — the rows build the load–extension line.',
  },
  {
    chip: 6,
    loadG: 300,
    stopwatch: 'idle',
    caption:
      "Six rows done — load against extension climbs in a straight line: 50 g for every centimetre, Hooke's law in action.",
  },
  {
    chip: 6,
    loadG: 300,
    stopwatch: 'frozen',
    frozenTime10S: 4.92,
    caption:
      'Slope of the line = 50 g per cm, so k = 0.98 × 50 ≈ 49 N/m; the oscillation rows give k = 4π²m/T² ≈ 48.95 N/m — the two methods agree.',
  },
];

export interface PendulumDemoFrame {
  chip: number;
  lengthCm: number;
  amplitudeDeg: number;
  stopwatch: StopwatchPhase;
  frozenTime10S?: number;
  caption: string;
}

export const PENDULUM_DEMO_FRAMES: readonly PendulumDemoFrame[] = [
  {
    chip: 1,
    lengthCm: 70,
    amplitudeDeg: 8,
    stopwatch: 'idle',
    caption: 'Reset the stopwatch and confirm the 0.00 s zero before the first timing.',
  },
  {
    chip: 1,
    lengthCm: 70,
    amplitudeDeg: 0,
    stopwatch: 'idle',
    caption: 'Set the first length L = 70.0 cm, measured from the clamp to the centre of the bob.',
  },
  {
    chip: 1,
    lengthCm: 70,
    amplitudeDeg: 8,
    stopwatch: 'idle',
    caption:
      'Draw the bob back to about 8° on the protractor — a small displacement keeps the motion simple harmonic.',
  },
  {
    chip: 1,
    lengthCm: 70,
    amplitudeDeg: 8,
    stopwatch: 'frozen',
    frozenTime10S: 16.79,
    caption:
      'Release and time: ten complete swings freeze the watch at 16.79 s — so T = 1.679 s and T² ≈ 2.82 s². Log the row.',
  },
  {
    chip: 4,
    lengthCm: 100,
    amplitudeDeg: 8,
    stopwatch: 'frozen',
    frozenTime10S: 20.07,
    caption:
      'Chip 4 at L = 100.0 cm: T ≈ 2.007 s — the one-metre pendulum ticks almost exactly two seconds.',
  },
  {
    chip: 6,
    lengthCm: 120,
    amplitudeDeg: 8,
    stopwatch: 'idle',
    caption:
      'Six rows logged — T² against L rises in a straight line through the origin; its slope ≈ 4.03 s² per metre gives g = 4π²/slope ≈ 9.8 m/s².',
  },
];
