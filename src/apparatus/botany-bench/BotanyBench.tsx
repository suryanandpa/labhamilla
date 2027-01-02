/**
 * Botany Bench dispatcher (`app-botany-bench`, MIT License).
 *
 * Lazily loaded chunk serving bot-06 (Solanaceae taxonomy) and bot-07 (pigment chromatography)
 * in Batch 1, extended with bot-08, bot-09 and bot-10 in Batch 2.
 */
import type { ApparatusContract } from '@/types';
import ChromatographyBench from './ChromatographyBench';
import SolanaceaeBench from './SolanaceaeBench';
import { BOT_07_ID } from './shared';

export default function BotanyBench(props: ApparatusContract) {
  if (props.labId === BOT_07_ID) {
    return <ChromatographyBench {...props} />;
  }
  return <SolanaceaeBench {...props} />;
}
