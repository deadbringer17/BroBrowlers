import { ROSTER, type CharacterDef } from './characters';
import type { CpuLevel } from './cpu';

export interface MatchSetup {
  versusCpu: boolean;
  cpuLevel: CpuLevel;
  p1: CharacterDef;
  p2: CharacterDef;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * Schermate fuori dalla partita: titolo, scelta modalità e personaggi, pausa, fine partita.
 * Solo DOM: pulsanti grandi, utilizzabili con il dito, il mouse o la tastiera.
 */
export class Menu {
  private el: HTMLElement;
  private setup: MatchSetup = { versusCpu: true, cpuLevel: 2, p1: ROSTER[0], p2: ROSTER[1] };

  constructor(root: HTMLElement, private onStart: (s: MatchSetup) => void) {
    this.el = root;
  }

  get visible(): boolean {
    return !this.el.hidden;
  }

  hide(): void {
    this.el.hidden = true;
    this.el.innerHTML = '';
  }

  private render(html: string, bind: Record<string, () => void>): void {
    this.el.hidden = false;
    this.el.innerHTML = `<div class="screen">${html}</div>`;
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-go]')) {
      b.addEventListener('click', () => bind[b.dataset.go!]?.());
    }
    this.el.querySelector<HTMLElement>('[data-go]')?.focus();
  }

  title(): void {
    this.render(
      `<h1 class="logo">BRO<br>BROWLERS</h1>
       <p class="sub">Picchiaduro a piattaforme. Butta l'avversario fuori dallo schermo.</p>
       <button class="big" data-go="play">Gioca</button>
       <button data-go="howto">Come si gioca</button>`,
      { play: () => this.mode(), howto: () => this.howTo() },
    );
  }

  howTo(): void {
    this.render(
      `<h2>Come si gioca</h2>
       <ul class="rules">
         <li><b>Più colpi prendi, più voli lontano.</b> La percentuale sale a ogni colpo.</li>
         <li><b>Esci dallo schermo e perdi una vita.</b> Ne hai 3: vince chi resta.</li>
         <li><b>A</b> attacca: da fermo (premi più volte per la combo), avanti, su, giù, in corsa e in aria.</li>
         <li><b>Scatta la direzione e premi A insieme</b>: attacco smash, il più forte (tieni A per caricarlo). Direzione già tenuta + A: colpo normale.</li>
         <li><b>B</b> speciale: da fermo, avanti, giù, e <b>su per risalire</b>. Ogni lottatore ha le sue.</li>
         <li><b>Scudo + A</b>: presa. Poi una direzione per lanciare, A per colpire chi tieni.</li>
         <li><b>Salto</b> in aria (Fang ne ha due). <b>Scudo</b>: para; con una direzione fai la capriola.</li>
         <li>Vicino al bordo ti <b>aggrappi</b>: su per risalire, salto per saltare, giù per lasciarti cadere.</li>
       </ul>
       <p class="keys">Tastiera P1: WASD muovi · J attacco · K speciale · Spazio salto · L scudo<br>
       P2: frecce · Num1 attacco · Num2 speciale · Num0 salto · Num3 scudo · oppure gamepad</p>
       <button class="big" data-go="back">Ho capito</button>`,
      { back: () => this.title() },
    );
  }

  mode(): void {
    this.render(
      `<h2>Modalità</h2>
       <button class="big" data-go="cpu1">Contro la CPU · facile</button>
       <button class="big" data-go="cpu2">Contro la CPU · normale</button>
       <button class="big" data-go="cpu3">Contro la CPU · difficile</button>
       <button data-go="vs">2 giocatori sullo stesso dispositivo</button>
       <button class="ghost" data-go="back">Indietro</button>`,
      {
        cpu1: () => this.pick(true, 1),
        cpu2: () => this.pick(true, 2),
        cpu3: () => this.pick(true, 3),
        vs: () => this.pick(false, 2),
        back: () => this.title(),
      },
    );
  }

  private pick(versusCpu: boolean, cpuLevel: CpuLevel): void {
    this.setup = { ...this.setup, versusCpu, cpuLevel };
    const card = (c: CharacterDef) =>
      `<button class="fighter" data-go="pick_${c.id}" style="--c:${hex(c.color)}">
         <span class="swatch"></span><b>${c.name}</b><small>${c.tagline}</small></button>`;
    this.render(
      `<h2>Scegli il tuo lottatore</h2>
       <div class="roster">${ROSTER.map(card).join('')}</div>
       <button class="ghost" data-go="back">Indietro</button>`,
      {
        ...Object.fromEntries(
          ROSTER.map((c) => [
            `pick_${c.id}`,
            () => {
              // Avversario a caso tra gli altri lottatori.
              const others = ROSTER.filter((r) => r.id !== c.id);
              const other = others[Math.floor(Math.random() * others.length)] ?? c;
              this.setup = { ...this.setup, p1: c, p2: other };
              this.hide();
              this.onStart(this.setup);
            },
          ]),
        ),
        back: () => this.mode(),
      },
    );
  }

  pause(actions: { resume: () => void; restart: () => void; quit: () => void; boxes: () => void }): void {
    this.render(
      `<h2>Pausa</h2>
       <button class="big" data-go="resume">Riprendi</button>
       <button data-go="restart">Ricomincia</button>
       <button data-go="boxes">Mostra/nascondi hitbox</button>
       <button class="ghost" data-go="quit">Menu principale</button>`,
      {
        resume: () => {
          this.hide();
          actions.resume();
        },
        restart: () => {
          this.hide();
          actions.restart();
        },
        boxes: actions.boxes,
        quit: () => {
          actions.quit();
          this.title();
        },
      },
    );
  }

  results(winner: CharacterDef | null, label: string, actions: { rematch: () => void; quit: () => void }): void {
    this.render(
      `<p class="sub">Fine partita</p>
       <h1 class="winner" style="--c:${winner ? hex(winner.color) : '#fff'}">${winner ? `Vince ${winner.name}!` : 'Pareggio'}</h1>
       <p class="sub">${label}</p>
       <button class="big" data-go="again">Rivincita</button>
       <button class="ghost" data-go="quit">Menu principale</button>`,
      {
        again: () => {
          this.hide();
          actions.rematch();
        },
        quit: () => {
          actions.quit();
          this.title();
        },
      },
    );
  }
}
