import type { RigId } from '../canon/rig';
import { BAKED, resolveMoves, type MoveData, type MoveSlot, type MoveSpec } from './moves';

/**
 * I lottatori, come DATI: corporatura, statistiche e mosse. Nessun codice per personaggio:
 * un lottatore nuovo è una voce in più qui (più il suo modello Blender).
 * Tutte le velocità in mm/frame, le accelerazioni in mm/frame².
 */
export interface Stats {
  /** 100 = medio. Più pesante = vola meno. */
  weight: number;
  walk: number;
  run: number;
  airMax: number;
  airAccel: number;
  fullHop: number;
  shortHop: number;
  doubleJump: number;
  /** Salti in aria. */
  airJumps: number;
  gravity: number;
  maxFall: number;
  fastFall: number;
}

export interface FighterDef {
  id: string;
  name: string;
  rig: RigId;
  stats: Stats;
  body: { halfWidth: number; height: number; crouchHeight: number };
  moves: Record<MoveSlot, MoveData>;
}

const BASE: Stats = {
  weight: 100, walk: 126, run: 200, airMax: 105, airAccel: 9, fullHop: 314, shortHop: 209, doubleJump: 294,
  airJumps: 1, gravity: 11, maxFall: 192, fastFall: 280,
};

type Specs = Record<MoveSlot, MoveSpec>;
const m = (anim: string, name: string, damage: number, kbBase: number, kbGrowth: number, angle: MoveSpec['angle'], extra: Partial<MoveSpec> = {}): MoveSpec =>
  ({ anim, name, damage, kbBase, kbGrowth, angle, ...extra });

function def(id: string, name: string, rig: FighterDef['rig'], stats: Partial<Stats>, specs: Specs): FighterDef {
  return { id, name, rig, stats: { ...BASE, ...stats }, body: { ...BAKED[rig].body }, moves: resolveMoves(rig, specs) };
}

/** Lanci comuni: la parte "colpo" dei lanci non usa hitbox, solo i dati. */
const throws = (f: string, b: string, u: string, d: string): Pick<Specs, 'fthrow' | 'bthrow' | 'uthrow' | 'dthrow'> => ({
  fthrow: m(f, 'Lancio avanti', 8, 60, 70, 'mid', { release: 0 }),
  bthrow: m(b, 'Lancio indietro', 10, 60, 85, 'back', { release: 0 }),
  uthrow: m(u, 'Lancio in alto', 7, 70, 65, 'up', { release: 0 }),
  dthrow: m(d, 'Lancio a terra', 6, 55, 45, 'pop', { release: 0 }),
});

export const ROSTER: FighterDef[] = [
  def('brace', 'Brace', 'biped', {}, {
    jab: m('jab', 'Diretto', 2, 20, 10, 'low'),
    jab2: m('jab2', 'Secondo diretto', 2, 22, 10, 'low'),
    jab3: m('jab3', 'Calcio alto', 5, 45, 70, 'mid'),
    ftilt: m('heavyKick', 'Calcio avanti', 10, 50, 105, 'mid'),
    utilt: m('upper', 'Montante', 8, 50, 95, 'up'),
    dtilt: m('lowKick', 'Calcio basso', 6, 40, 55, 'low'),
    dashAttack: m('flyingKick', 'Calcio volante', 10, 55, 85, 'mid', { special: { kind: 'lunge', speed: 140 } }),
    fsmash: m('haymaker', 'Pugno caricato', 17, 60, 150, 'mid'),
    usmash: m('overhead', 'Doppio pugno in alto', 15, 60, 140, 'up'),
    dsmash: m('splitKick', 'Spaccata', 13, 55, 125, 'low'),
    nair: m('midPunch', 'Gancio aereo', 8, 45, 80, 'diag'),
    fair: m('heavyKick', 'Calcio aereo avanti', 12, 50, 110, 'mid'),
    bair: m('backKick', 'Calcio aereo indietro', 13, 55, 115, 'back'),
    uair: m('upper', 'Montante aereo', 9, 45, 100, 'up'),
    dair: m('stomp', 'Pestone', 13, 40, 95, 'spike'),
    neutralB: m('palmBlast', 'Onda d\'urto', 8, 45, 60, 'mid', { special: { kind: 'projectile', speed: 135, life: 16, radius: 230, height: 1250 } }),
    sideB: m('shoulderCharge', 'Spallata', 11, 60, 90, 'mid', { special: { kind: 'lunge', speed: 170, hover: true } }),
    upB: m('risingFist', 'Montante volante', 7, 55, 65, 'up', { special: { kind: 'recovery', lift: 348, drift: 50 } }),
    downB: m('counter', 'Contrattacco', 0, 0, 0, 'mid', { special: { kind: 'counter' } }),
    counterHit: m('counterStrike', 'Contro-pugno', 12, 70, 110, 'mid'),
    grab: m('grab', 'Presa', 0, 0, 0, 'mid'),
    ...throws('throwF', 'throwB', 'throwU', 'throwD'),
  }),
  def('volt', 'Volt', 'biped', { weight: 88, walk: 143, run: 242, airMax: 118, fullHop: 327, doubleJump: 314, gravity: 13, fastFall: 296 }, {
    jab: m('jab', 'Scossa rapida', 2, 18, 10, 'low'),
    jab2: m('jab2', 'Doppia scossa', 2, 20, 10, 'low'),
    jab3: m('spinKick', 'Calcio rotante', 4, 45, 65, 'mid'),
    ftilt: m('heavyKick', 'Calcio teso', 9, 45, 100, 'mid'),
    utilt: m('upper', 'Montante elettrico', 7, 45, 95, 'up'),
    dtilt: m('lowKick', 'Spazzata', 5, 35, 55, 'low'),
    dashAttack: m('flyingKick', 'Calcio in corsa', 8, 50, 80, 'mid', { special: { kind: 'lunge', speed: 180 } }),
    fsmash: m('haymaker', 'Pugno fulmine', 15, 55, 145, 'mid'),
    usmash: m('overhead', 'Colonna elettrica', 14, 55, 140, 'up'),
    dsmash: m('splitKick', 'Spaccata scarica', 12, 50, 120, 'low'),
    nair: m('spinKick', 'Trottola', 7, 40, 80, 'diag'),
    fair: m('heavyKick', 'Calcio aereo', 10, 45, 105, 'mid'),
    bair: m('backKick', 'Calcio all\'indietro', 12, 50, 110, 'back'),
    uair: m('upper', 'Montante aereo', 8, 40, 100, 'up'),
    dair: m('stomp', 'Pestone', 11, 35, 90, 'spike'),
    neutralB: m('palmBlast', 'Sfera elettrica', 6, 35, 45, 'low', { special: { kind: 'projectile', speed: 99, life: 75, radius: 150, height: 1250 } }),
    sideB: m('flyingKick', 'Saetta', 9, 50, 85, 'mid', { special: { kind: 'lunge', speed: 240, hover: true } }),
    upB: m('risingFist', 'Salto a scarica', 6, 50, 60, 'up', { special: { kind: 'recovery', lift: 382, drift: 80 } }),
    downB: m('diveKick', 'Calcio in picchiata', 9, 45, 85, 'diag', { special: { kind: 'pound', speed: 240 } }),
    counterHit: m('counterStrike', 'Contro-pugno', 10, 60, 100, 'mid'),
    grab: m('grab', 'Presa', 0, 0, 0, 'mid'),
    ...throws('throwF', 'throwB', 'throwU', 'throwD'),
  }),
  def('krag', 'Krag', 'saurian', { weight: 135, walk: 94, run: 168, airMax: 88, airAccel: 7, fullHop: 304, shortHop: 200, doubleJump: 266, gravity: 13, maxFall: 216, fastFall: 304 }, {
    jab: m('bite', 'Morso', 4, 25, 15, 'low'),
    jab2: m('bite', 'Secondo morso', 4, 28, 15, 'low'),
    jab3: m('tailSpin', 'Giro di coda', 7, 55, 80, 'mid'),
    ftilt: m('lungeRam', 'Testata', 12, 60, 105, 'mid'),
    utilt: m('headToss', 'Colpo di muso', 10, 55, 100, 'up'),
    dtilt: m('stompLow', 'Zampata a terra', 8, 45, 60, 'low'),
    dashAttack: m('lungeRam', 'Carica', 13, 60, 95, 'mid', { special: { kind: 'lunge', speed: 150 } }),
    fsmash: m('chomp', 'Morsa', 22, 65, 160, 'mid'),
    usmash: m('headToss', 'Lancio di testa', 18, 65, 150, 'up'),
    dsmash: m('tailSpin', 'Coda rotante', 16, 60, 130, 'low'),
    nair: m('tailSpin', 'Vortice di coda', 11, 50, 90, 'diag'),
    fair: m('bite', 'Morso aereo', 12, 50, 110, 'mid'),
    bair: m('tailSwipe', 'Frustata di coda', 15, 60, 120, 'back'),
    uair: m('headToss', 'Testata in alto', 12, 50, 105, 'up'),
    dair: m('stompBoth', 'Schiacciata', 15, 45, 100, 'spike'),
    neutralB: m('roar', 'Ruggito', 7, 70, 55, 'mid', { special: { kind: 'projectile', speed: 72, life: 14, radius: 380, height: 1200 } }),
    sideB: m('lungeRam', 'Sfondamento', 14, 65, 100, 'mid', { special: { kind: 'lunge', speed: 160, hover: true } }),
    upB: m('leapSpin', 'Balzo rotante', 9, 55, 70, 'up', { special: { kind: 'recovery', lift: 332, drift: 50 } }),
    downB: m('stompBoth', 'Terremoto', 16, 55, 105, 'pop', { special: { kind: 'pound', speed: 272 } }),
    counterHit: m('chomp', 'Morsa', 14, 60, 110, 'mid'),
    grab: m('grab', 'Presa di mascelle', 0, 0, 0, 'mid'),
    fthrow: m('tossF', 'Lancio di muso', 10, 65, 75, 'mid', { release: 0 }),
    bthrow: m('tailSpin', 'Lancio rotante', 12, 65, 90, 'back', { release: 0 }),
    uthrow: m('headToss', 'Lancio in aria', 9, 70, 70, 'up', { release: 0 }),
    dthrow: m('stompLow', 'Schiacciata a terra', 8, 55, 50, 'pop', { release: 0 }),
  }),
  def('fang', 'Fang', 'quadruped', { weight: 82, walk: 147, run: 273, airMax: 116, fullHop: 304, shortHop: 200, doubleJump: 285, airJumps: 2, gravity: 11, fastFall: 288 }, {
    jab: m('bite', 'Morso rapido', 2, 18, 10, 'low'),
    jab2: m('bite', 'Doppio morso', 2, 20, 10, 'low'),
    jab3: m('spinRoll', 'Capriola', 4, 45, 65, 'mid'),
    ftilt: m('pawSwipe', 'Zampata', 8, 45, 100, 'mid'),
    utilt: m('snapUp', 'Morso in alto', 7, 45, 95, 'up'),
    dtilt: m('lowBite', 'Morso basso', 5, 35, 55, 'low'),
    dashAttack: m('pounce', 'Assalto', 9, 50, 85, 'mid', { special: { kind: 'lunge', speed: 190 } }),
    fsmash: m('pounce', 'Balzo feroce', 15, 55, 145, 'mid', { special: { kind: 'lunge', speed: 120 } }),
    usmash: m('rearUp', 'Impennata', 14, 55, 140, 'up'),
    dsmash: m('sweep', 'Spazzata di coda', 12, 50, 120, 'low'),
    nair: m('spinRoll', 'Rotolata', 7, 40, 80, 'diag'),
    fair: m('pawSwipe', 'Graffio aereo', 9, 45, 100, 'mid'),
    bair: m('hindKick', 'Calcio posteriore', 12, 50, 115, 'back'),
    uair: m('snapUp', 'Morso al cielo', 8, 40, 100, 'up'),
    dair: m('divePounce', 'Piombata', 10, 35, 90, 'spike'),
    neutralB: m('howl', 'Ululato', 5, 40, 40, 'mid', { special: { kind: 'projectile', speed: 108, life: 28, radius: 240, height: 900 } }),
    sideB: m('pounce', 'Balzo laterale', 10, 55, 90, 'mid', { special: { kind: 'lunge', speed: 220, hover: true } }),
    upB: m('leapUp', 'Balzo verticale', 7, 50, 60, 'up', { special: { kind: 'recovery', lift: 366, drift: 80 } }),
    downB: m('divePounce', 'Picchiata', 10, 45, 85, 'diag', { special: { kind: 'pound', speed: 256 } }),
    counterHit: m('bite', 'Morso', 8, 50, 90, 'mid'),
    grab: m('grab', 'Presa di denti', 0, 0, 0, 'mid'),
    fthrow: m('tossF', 'Lancio di muso', 7, 55, 70, 'mid', { release: 0 }),
    bthrow: m('spinRoll', 'Lancio in capriola', 9, 55, 85, 'back', { release: 0 }),
    uthrow: m('rearUp', 'Lancio impennato', 6, 65, 65, 'up', { release: 0 }),
    dthrow: m('lowBite', 'Morso a terra', 6, 50, 45, 'pop', { release: 0 }),
  }),
  // Draghetto (modello di Salvatore fatto con Meshy): leggero, tre salti, testate e colpi di coda, palla di fuoco.
  def('ember', 'Emberback', 'chibi', { weight: 78, walk: 130, run: 215, airMax: 122, airAccel: 10, fullHop: 300, shortHop: 200, doubleJump: 270, airJumps: 2, gravity: 10, maxFall: 175, fastFall: 270 }, {
    jab: m('claw', 'Artiglio di brace', 2, 18, 10, 'low'),
    jab2: m('jab2', 'Doppia zampata', 2, 20, 10, 'low'),
    jab3: m('headbutt', 'Testata finale', 5, 45, 65, 'mid'),
    ftilt: m('headbutt', 'Testata', 8, 45, 100, 'mid'),
    utilt: m('hornUp', 'Cresta in alto', 7, 45, 95, 'up'),
    dtilt: m('lowKick', 'Calcetto basso', 5, 35, 55, 'low'),
    dashAttack: m('headbutt', 'Carica a testa bassa', 9, 50, 85, 'mid', { special: { kind: 'lunge', speed: 180 } }),
    fsmash: m('skullBash', 'Testata tonante', 16, 55, 145, 'mid'),
    usmash: m('hornUp', 'Eruzione di cresta', 14, 55, 140, 'up'),
    dsmash: m('tailSpin', 'Trottola di coda', 12, 50, 120, 'low'),
    nair: m('tailSpin', 'Coda rotante', 7, 40, 80, 'diag'),
    fair: m('headbutt', 'Testata aerea', 9, 45, 100, 'mid'),
    bair: m('tailWhip', 'Frustata di coda', 12, 50, 115, 'back'),
    uair: m('hornUp', 'Cresta al cielo', 8, 40, 100, 'up'),
    dair: m('stomp', 'Pestone', 10, 35, 90, 'spike'),
    neutralB: m('fireBreath', 'Soffio di fuoco', 7, 40, 50, 'mid', { special: { kind: 'projectile', speed: 120, life: 40, radius: 200, height: 940, gravity: 2 } }),
    sideB: m('emberRush', 'Razzo di brace', 10, 55, 90, 'mid', { special: { kind: 'lunge', speed: 230, hover: true } }),
    upB: m('flareRise', 'Ascesa di fuoco', 6, 50, 60, 'up', { special: { kind: 'recovery', lift: 360, drift: 90 } }),
    downB: m('diveKick', 'Meteora', 10, 45, 85, 'diag', { special: { kind: 'pound', speed: 250 } }),
    counterHit: m('counterStrike', 'Contro-testata', 8, 50, 90, 'mid'),
    grab: m('grab', 'Presa', 0, 0, 0, 'mid'),
    fthrow: m('throwF', 'Spinta', 7, 55, 70, 'mid', { release: 0 }),
    bthrow: m('throwB', 'Lancio di coda', 9, 55, 85, 'back', { release: 0 }),
    uthrow: m('throwU', 'Lancio in alto', 6, 65, 65, 'up', { release: 0 }),
    dthrow: m('throwD', 'Schiacciata', 6, 50, 45, 'pop', { release: 0 }),
  }),
];

/** Il frame di "rilascio" dei lanci è il keyframe d'impatto della loro animazione. */
for (const f of ROSTER) for (const s of ['fthrow', 'bthrow', 'uthrow', 'dthrow'] as const) f.moves[s].release = f.moves[s].startup;

export const fighterDef = (kind: number): FighterDef => ROSTER[kind] ?? ROSTER[0];
