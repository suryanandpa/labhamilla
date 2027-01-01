/**
 * Shared Lab-Table kernel barrel (MIT License).
 *
 * Opt-in: this barrel is NOT re-exported from `src/apparatus/shared/index.ts`, so no
 * existing consumer's types shift. Unregistered, subject-agnostic, zero npm deps.
 */
export * from './objectModel';
export * from './verbs';
export * from './reactionTables';
export * from './eventLog';
export * from './examGuard';
export * from './scene/geometry';
export { LabTableScene, type LabTableSceneProps } from './scene/LabTableScene';
export {
  TableObjectArt,
  OutcomeGlyph,
  BuretteGauge,
  ThermometerGauge,
  type TableObjectArtProps,
  type OutcomeGlyphProps,
} from './scene/TableObjectArt';
