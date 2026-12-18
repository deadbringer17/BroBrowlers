/**
 * I lottatori. Tutti condividono lo stesso scheletro e le stesse mosse (il manichino ufficiale):
 * cambiano solo l'aspetto, cioè il "vestito" modellato in Blender (scripts/blender/fighters.py).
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
}

export const ROSTER: CharacterDef[] = [
  { id: 'brace', name: 'Brace', tagline: 'Picchiatore di strada, guantoni pesanti', color: 0xff7a3d, fallback: 0xd9774f, model: 'models/brace.glb' },
  { id: 'volt', name: 'Volt', tagline: 'Pilota elettrico, casco e spalline', color: 0x3da2ff, fallback: 0x4f86d9, model: 'models/volt.glb' },
];
