/**
 * 3-Tier Roast Intensity Dial (DESIGN.md v3.0 §9).
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 * Default tier: 'chayakada'. Persisted under APP_CONFIG.storageKeys.roastTier.
 */

export const ROAST_TIERS = ['classroom', 'chayakada', 'unfiltered'] as const;
export type RoastTier = (typeof ROAST_TIERS)[number];
export const DEFAULT_ROAST_TIER: RoastTier = 'chayakada';

export const ROAST_TIER_META: Readonly<
  Record<RoastTier, { label: string; short: string; hint: string }>
> = {
  classroom: {
    label: 'Classroom',
    short: 'Class',
    hint: 'Warm, encouraging, teacher-safe English.',
  },
  chayakada: {
    label: 'Chayakada',
    short: 'Chaya',
    hint: 'Cheeky Kerala tea-shop senior — Manglish + English.',
  },
  unfiltered: {
    label: 'Unfiltered',
    short: 'Raw',
    hint: 'Raw deadpan bro-roast energy. Still on your side!',
  },
};

export type RoastBucket =
  | 'primaryCta'
  | 'clueBtn'
  | 'mildWrong'
  | 'bigFail'
  | 'loading'
  | 'victory'
  | 'idleNudge'
  | 'practiceWelcome'
  | 'examWelcome'
  | 'comingSoon'
  | 'easterEgg'
  | 'errorScreen';

export type RoastLines = Readonly<Record<RoastBucket, string>>;

export const ROAST_COPY: Readonly<Record<RoastTier, RoastLines>> = {
  classroom: {
    primaryCta: 'Ready to practice?',
    clueBtn: 'Give me a clue',
    mildWrong: 'Not quite. Take a breath and check that step again.',
    bigFail: 'That is okay! Mistakes are how the bench teaches you. Try once more.',
    loading: 'One moment, getting your bench ready...',
    victory: 'Well done! You worked through it carefully.',
    idleNudge: 'Take your time. Tap the next step whenever you are ready.',
    practiceWelcome: 'Welcome to Guided Practice. We will go one small step at a time.',
    examWelcome: 'Exam Test started. The timer is running. Stay calm and read each question twice.',
    comingSoon: 'This interactive bench is still being built. The rest of the workspace is ready to explore.',
    easterEgg: 'You found the secret Lab Buddy handshake! Keep curious.',
    errorScreen: 'Something went wrong on this screen. Reload once and your saved work stays safe.',
  },
  chayakada: {
    primaryCta: 'Set Aakkam!',
    clueBtn: 'Kurachu Clue Tharam',
    mildWrong: 'Alla! Physics-inu athu ishtappettilla.',
    bigFail: 'Parihaaram simple aanu! Chayakada open cheyyam.',
    loading: 'Railway gate-ile pole wait cheyyu...',
    victory: 'Adipoli! Full marks range-il ethi. Chaya on the house!',
    idleNudge: 'Hey, evide aanu? Oru cheriya step cheyyam, vaa!',
    practiceWelcome: 'Guided Practice-il step-by-step pokam. Njan koode undu, tension venda.',
    examWelcome: 'Exam Test! Timer start aayi. Njan silent aanu — ninte samayam, ninte kayyil.',
    comingSoon: 'Ithu innu thanne ready alla. Kurachu wait, pinne full cartoon-il varum!',
    easterEgg: 'Aha! Ninte nottam kandu! Coconut bonda on the house.',
    errorScreen: 'Oho, entho oru kuzhappam. Onnu reload adichu nokkam, tension venda.',
  },
  unfiltered: {
    primaryCta: 'Pottikkam, Vaa!',
    clueBtn: 'Vayya Alle? Clue Edukku',
    mildWrong: 'Thettu! Veendum aalochikku, aashane.',
    bigFail: 'Enthuttaa ithu?! Urangiyo? Touch cheyyu!',
    loading: 'Kazhappu moothu test cheythathalle?',
    victory: 'Kolaami! Ithaanu ente aal. Full marks, no bakwaas.',
    idleNudge: 'Hey sleeping beauty, bench-il kayyi veykku. Oru step, adhil kooduthal alla!',
    practiceWelcome: 'Guided Practice. Njan step-by-step pidichu nadathum, nee vettikkenda.',
    examWelcome: 'Exam Test. Timer odunnu. Njan deadpan aanu — clue chodikkan pattilla, sheri ayittu ezhuthu.',
    comingSoon: 'Ithu ithuvare ready aayittilla. Chumma irunnu kaanathe, baakki ullathu onnu nokku.',
    easterEgg: 'Kandu pidichu! Lab Buddy-nu oru coconut bonda kitti. Nee thanne sherikkum oru aashaan.',
    errorScreen: 'Aiyyo, screen veezhnu. Reload adichu onnu nokku; ninte saved settings safe aanu.',
  },
} as const;

/** Extra rotating one-liners for the 5-tap Lab Buddy Easter egg. */
export const BONUS_ROASTS: Readonly<Record<RoastTier, readonly string[]>> = {
  classroom: [
    'Five taps! Lab Buddy says thanks for paying attention.',
    'Secret handshake unlocked. Now back to the bench, scientist.',
  ],
  chayakada: [
    'Annu, vere oru bonda. Innu oru clue free aayi tharam!',
    'Nee ente favourite student aanu. Aa secret aarodu parayallae.',
  ],
  unfiltered: [
    'Fifth tap! Nee thanne aanu boss. Innu clue free, naale cash.',
    'Kandu! Ivide vare ethiyo? Pinne bench-il enthu pattunnu ennu nokkam.',
  ],
};

/** Pick a deterministic bonus roast for the Easter egg. */
export function pickBonusRoast(tier: RoastTier, index: number): string {
  const lines = BONUS_ROASTS[tier];
  return lines[Math.abs(index) % lines.length] ?? ROAST_COPY[tier].easterEgg;
}
