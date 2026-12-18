import { RIGS } from '../canon/rigs';
import type { Rig } from '../canon/rig';
import { ROSTER as SIM_ROSTER } from '../sim/roster';

/**
 * L'aspetto dei lottatori. La parte di gioco (corporatura, statistiche, mosse) sta in src/sim/roster.ts;
 * qui ci sono colori, descrizione e modello Blender (scripts/blender/fighters.py).
 */
export interface CharacterDef {
  id: string;
  name: string;
  tagline: string;
  /** Colore principale: interfaccia, scudo, effetti. */
  color: number;
  /** Colore del manichino di riserva, se il modello non è ancora caricato. */
  fallback: number;
  model: string;
  /** Indice nel roster della simulazione. */
  kind: number;
  rig: Rig;
}

const LOOKS: Array<Omit<CharacterDef, 'kind' | 'rig' | 'name'>> = [
  { id: 'brace', tagline: 'Picchiatore di strada: pugni pesanti e contrattacco', color: 0xff7a3d, fallback: 0xd9774f, model: 'models/brace.glb' },
  { id: 'volt', tagline: 'Pilota elettrico: veloce, sfera a distanza', color: 0x3da2ff, fallback: 0x4f86d9, model: 'models/volt.glb' },
  { id: 'krag', tagline: 'Dinosauro: pesantissimo, morsi e colpi di coda', color: 0x7bd35a, fallback: 0x5f9a4a, model: 'models/krag.glb' },
  { id: 'fang', tagline: 'Lupo: il più rapido, tre salti, balzi feroci', color: 0xb58cff, fallback: 0x8a7aa8, model: 'models/fang.glb' },
  { id: 'ember', tagline: 'Draghetto: leggero, tre salti, testate, coda e palle di fuoco', color: 0xff4d2e, fallback: 0xd2552f, model: 'models/ember.glb' },
];

export const ROSTER: CharacterDef[] = LOOKS.map((l) => {
  const kind = SIM_ROSTER.findIndex((f) => f.id === l.id);
  if (kind < 0) throw new Error(`Lottatore ${l.id} mancante nel roster della simulazione`);
  const sim = SIM_ROSTER[kind];
  return { ...l, kind, name: sim.name, rig: RIGS[sim.rig] };
});
