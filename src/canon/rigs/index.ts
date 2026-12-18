import type { Rig, RigId } from '../rig';
import { BIPED } from './biped';
import { CHIBI } from './chibi';
import { QUADRUPED } from './quadruped';
import { SAURIAN } from './saurian';

export const RIGS: Record<RigId, Rig> = { biped: BIPED, saurian: SAURIAN, quadruped: QUADRUPED, chibi: CHIBI };
