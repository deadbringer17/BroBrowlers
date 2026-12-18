import { MAX_HP } from '../sim/constants';
import { MOVES, MOVE_LIST, frameAdvantage, phaseAt, totalFrames } from '../sim/moves';
import type { Fighter, GameState } from '../sim/state';
import type { HitEvent } from '../sim/step';
import type { DummyMode } from './controls';

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export class Hud {
  private hp: [HTMLElement, HTMLElement];
  private debug: HTMLElement;
  private log: HTMLElement;
  private banner: HTMLElement;
  private lines: string[] = [];
  private root: HTMLElement;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="bars">
        <div class="bar"><div class="fill" id="hp0"></div><span>P1 (tu)</span></div>
        <div class="bar right"><div class="fill" id="hp1"></div><span>P2</span></div>
      </div>
      <div class="banner" id="banner"></div>
      <div class="toolbar">
        <button data-a="p2" id="p2btn">P2: CPU</button>
        <button data-a="hitbox">Hitbox</button>
        <button data-a="pause" id="pausebtn">Pausa</button>
        <button data-a="step" id="stepbtn">+1 frame</button>
        <button data-a="reset">Reset</button>
      </div>
      <pre class="panel debug" id="debug"></pre>
      <pre class="panel log" id="log"></pre>
      <div class="panel help">
        <b>P1</b> WASD muovi · U jab · I pugno medio · J calcio basso · K calcio pesante<br>
        <b>P2</b> frecce · Num4 / Num5 / Num1 / Num2 · oppure gamepad<br>
        Avanti/indietro = verso/lontano dall'avversario · su/giù tap = sidestep · giù tenuto = accovacciata<br>
        Parare: tieni indietro (in piedi para alti e medi, giù+indietro para i bassi)<br>
        <b>H</b> hitbox · <b>T</b> P2 (CPU, umano, manichino) · <b>P</b> pausa · <b>N</b> frame successivo · <b>R</b> reset
      </div>
      <pre class="panel framedata">${frameDataTable()}</pre>`;
    this.hp = [root.querySelector('#hp0')!, root.querySelector('#hp1')!];
    this.debug = root.querySelector('#debug')!;
    this.log = root.querySelector('#log')!;
    this.banner = root.querySelector('#banner')!;
    this.root = root;
  }

  /** I tasti della barra in alto (utili soprattutto da telefono). */
  onAction(cb: (name: string) => void): void {
    for (const b of this.root.querySelectorAll<HTMLElement>('.toolbar button')) {
      b.addEventListener('click', () => cb(b.dataset.a!));
    }
  }

  onEvents(events: HitEvent[]): void {
    for (const e of events) {
      const who = e.attacker === 0 ? 'P1' : 'P2';
      const what = e.kind === 'hit' ? 'HIT  ' : 'BLOCK';
      this.lines.unshift(`${who} ${MOVES[e.moveId].name.padEnd(24)} ${what} ${signed(e.advantage).padStart(4)}`);
    }
    this.lines.length = Math.min(this.lines.length, 8);
    this.log.textContent = 'Ultimi contatti (vantaggio in frame)\n' + this.lines.join('\n');
  }

  update(s: GameState, paused: boolean, dummy: DummyMode): void {
    for (let i = 0; i < 2; i++) this.hp[i].style.width = `${(s.fighters[i].hp / MAX_HP) * 100}%`;
    this.banner.textContent = s.koTimer > 0 ? 'K.O.' : paused ? 'PAUSA' : '';
    this.root.querySelector('#p2btn')!.textContent = `P2: ${dummy}`;
    this.root.querySelector('#pausebtn')!.textContent = paused ? 'Riprendi' : 'Pausa';
    this.root.querySelector<HTMLElement>('#stepbtn')!.hidden = !paused;
    this.debug.textContent = `frame ${s.frame}\n` + s.fighters.map((f, i) => describe(f, i)).join('\n');
  }
}

function describe(f: Fighter, i: number): string {
  let what: string = f.state;
  if (f.state === 'attack' && f.moveId) {
    const m = MOVES[f.moveId];
    what = `${m.name} ${phaseAt(m, f.t)} ${f.t}/${totalFrames(m)}`;
  }
  if (f.state === 'hitstun' || f.state === 'blockstun') what += ` (${f.stun})`;
  const stop = f.hitstop > 0 ? `  hitstop ${f.hitstop}` : '';
  return `P${i + 1} ${String(f.hp).padStart(4)} hp  ${what}${stop}`;
}

function frameDataTable(): string {
  const head = 'Colpo                     liv   start att rec  hit  block';
  const rows = MOVE_LIST.map(
    (m) =>
      `${m.name.padEnd(25)} ${m.level.padEnd(5)} i${String(m.startup).padEnd(4)} ${String(m.active).padStart(3)} ${String(m.recovery).padStart(3)}  ${signed(frameAdvantage(m, false)).padStart(3)}  ${signed(frameAdvantage(m, true)).padStart(5)}`,
  );
  return [head, ...rows].join('\n');
}
