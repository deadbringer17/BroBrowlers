/**
 * CORPORATURE ("rig"): ogni lottatore appartiene a una corporatura canonica, cioè uno scheletro
 * a proporzioni fisse con la sua libreria di animazioni. Umani, dinosauri e quadrupedi hanno ossa
 * diverse, ma la simulazione vede solo le tabelle intere "cotte" da qui (hitbox per frame).
 *
 * Spazio del personaggio, in millimetri: +y in alto, +z in avanti (verso l'avversario),
 * +x verso la SINISTRA del lottatore. Nella posa di riposo tutte le rotazioni sono zero.
 * Rotazioni in gradi, ordine X poi Y poi Z. Con X negativa un osso che punta in basso va in avanti,
 * uno che punta in avanti si alza, uno che punta indietro (coda) si abbassa.
 */
export type Vec3 = [number, number, number];
export type Pose = Record<string, Vec3>;

export interface BoneDef {
  name: string;
  parent: string | null;
  /** Posizione dell'articolazione rispetto a quella del genitore, a riposo. */
  offset: Vec3;
  /** Dove finisce il segmento, rispetto alla propria articolazione, a riposo. */
  tip: Vec3;
  /** Spessore (per le capsule di riserva). */
  radius: number;
}

export interface PoseKey {
  frame: number;
  pose: Pose;
  /** Spostamento del bacino (mm). */
  root?: Vec3;
}

/** Una hitbox: sfera sulla punta (o, con `at`, in un punto del segmento: 0 = giunto, 1 = punta). */
export interface HitDef {
  bone: string;
  radius: number;
  at?: number;
}

export interface AttackAnim {
  id: string;
  startup: number; // numero del primo frame attivo (= keyframe d'impatto)
  active: number;
  recovery: number;
  /** Ossa che portano le hitbox. Vuoto = animazione senza colpo (es. lanci). */
  hits: HitDef[];
  keys: PoseKey[];
}

export interface PoseRoot {
  pose: Pose;
  root: Vec3;
}

export type StatePoseName =
  | 'guard' | 'crouch' | 'hitstun' | 'shield' | 'air' | 'fall' | 'jumpsquat' | 'dodge'
  | 'helpless' | 'ledge' | 'holding' | 'held' | 'charge' | 'counter';

export interface Rig {
  id: RigId;
  bones: BoneDef[];
  /** Ingombro per la simulazione (mm). */
  body: { halfWidth: number; height: number; crouchHeight: number };
  states: Record<StatePoseName, PoseRoot>;
  /** Ciclo di camminata/corsa: fase in radianti, `run` da 0 (passo) a 1 (corsa). */
  walk: (phase: number, run: number) => PoseRoot;
  attacks: Record<string, AttackAnim>;
}

export type RigId = 'biped' | 'saurian' | 'quadruped' | 'chibi';

/** Comodo per scrivere le pose: la guardia più qualche osso cambiato. */
export const over = (base: Pose, changes: Pose): Pose => ({ ...base, ...changes });

/** Keyframe di guardia. */
export const guardKey = (rig: { pose: Pose; root: Vec3 }, frame: number): PoseKey => ({ frame, pose: rig.pose, root: rig.root });
