/**
 * Botany Bench dispatcher (`app-botany-bench`, MIT License).
 *
 * Lazily loaded chunk serving all 5 taxonomy & physiology labs (bot-06..bot-10).
 */
import type { ApparatusContract } from '@/types';
import ChromatographyBench from './ChromatographyBench';
import HydrillaBench from './HydrillaBench';
import SolanaceaeBench from './SolanaceaeBench';
import StomataBench from './StomataBench';
import YeastBench from './YeastBench';
import { BOT_07_ID, BOT_08_ID, BOT_09_ID, BOT_10_ID } from './shared';

export default function BotanyBench(props: ApparatusContract) {
  switch (props.labId) {
    case BOT_07_ID:
      return <ChromatographyBench {...props} />;
    case BOT_08_ID:
      return <HydrillaBench {...props} />;
    case BOT_09_ID:
      return <YeastBench {...props} />;
    case BOT_10_ID:
      return <StomataBench {...props} />;
    default:
      return <SolanaceaeBench {...props} />;
  }
}
