import type { GameState } from '../sim/state';
import type { CharacterDef } from './characters';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Colore della percentuale: bianco a 0%, giallo, arancio, rosso scuro oltre il 150%. */
function percentColor(p: number): string {
  const stops: Array<[number, [number, number, number]]> = [
    [0, [255, 255, 255]],
    [50, [255, 226, 110]],
    [100, [255, 128, 60]],
    [150, [200, 30, 30]],
    [250, [110, 10, 10]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    const [p0, c0] = stops[i - 1];
    if (p <= p1) {
      const k = (p - p0) / (p1 - p0);
      return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(',')})`;
    }
  }
  return 'rgb(110,10,10)';
}

/** Pannelli in basso: nome, percentuale grande e vite di ciascun lottatore. */
export class Hud {
  private cards: Array<{ pct: HTMLElement; stocks: HTMLElement; root: HTMLElement; last: number }> = [];
  private root: HTMLElement;
  private banner: HTMLElement;
  private bannerTimer = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `<div class="cards" id="cards"></div><div class="banner" id="banner"></div>
      <button class="pausebtn" id="pausebtn" aria-label="Pausa">❚❚</button>`;
    this.banner = root.querySelector('#banner')!;
  }

  onPause(cb: () => void): void {
    this.root.querySelector('#pausebtn')!.addEventListener('click', cb);
  }

  setFighters(defs: CharacterDef[], labels: string[]): void {
    const box = this.root.querySelector('#cards')!;
    box.innerHTML = defs
      .map(
        (d, i) => `<div class="card" style="--c:${hex(d.color)}">
          <div class="who"><span class="tag">${labels[i]}</span> ${d.name}</div>
          <div class="pct" data-i="${i}">0<small>%</small></div>
          <div class="stocks"></div>
        </div>`,
      )
      .join('');
    this.cards = [...box.querySelectorAll<HTMLElement>('.card')].map((root) => ({
      root,
      pct: root.querySelector('.pct')!,
      stocks: root.querySelector('.stocks')!,
      last: -1,
    }));
  }

  show(text: string, frames = 60): void {
    this.banner.textContent = text;
    this.banner.classList.remove('pop');
    void this.banner.offsetWidth; // riavvia l'animazione
    this.banner.classList.add('pop');
    this.bannerTimer = frames;
  }

  tick(): void {
    if (this.bannerTimer > 0 && --this.bannerTimer === 0) this.banner.textContent = '';
  }

  update(s: GameState): void {
    s.fighters.forEach((f, i) => {
      const c = this.cards[i];
      if (!c) return;
      if (c.last !== f.percent) {
        if (f.percent > c.last && c.last >= 0) {
          c.pct.classList.remove('shake');
          void c.pct.offsetWidth;
          c.pct.classList.add('shake');
        }
        c.last = f.percent;
        c.pct.innerHTML = `${f.percent}<small>%</small>`;
        c.pct.style.color = percentColor(f.percent);
      }
      c.root.classList.toggle('out', f.stocks <= 0);
      const want = '●'.repeat(Math.max(0, f.stocks));
      if (c.stocks.textContent !== want) c.stocks.textContent = want;
    });
  }
}
