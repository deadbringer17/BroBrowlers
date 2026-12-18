# CLAUDE.md: regole per lavorare su Bro Browlers

Leggi questo file prima di ogni lavoro sul repo. Il README spiega il gioco; qui ci sono le **regole**.

## 1. Cos'è il progetto

- **Platform fighter 1 contro 1 da browser**: percentuale di danno, knockback che cresce con la
  percentuale, chi esce dalle zone di KO perde una vita. Feel del genere, ma **tutto originale**.
- **Vietato**: nomi, personaggi, stage, arte, musica, suoni, loghi o UI copiati da Nintendo /
  Super Smash Bros o da qualunque altro gioco esistente. Si prende il genere e le meccaniche, mai l'identità.
- **Stack**: TypeScript (strict) + Three.js + Vite, test con Vitest, modelli da Blender (`bpy`).
- **Obiettivo**: prodotto finito, con grafica curata e almeno uno stage completo.

## 2. Chi decide e come si comunica

- **Claude prende ogni decisione tecnica** senza chiedere (autorizzazione di Salvatore). Si chiede
  solo per scelte di prodotto/gusto che cambiano l'obiettivo, o per passi irreversibili.
- **Salvatore è ADHD disattentivo**: risposte **brevi**, la cosa importante **in grassetto e in cima**,
  al massimo una domanda per volta, niente muri di testo. Liste corte, una cosa per riga.
- **Salvatore prova il gioco solo dal telefono** (spesso senza rete locale): un "fatto" senza
  prova giocabile sul telefono non è fatto. Vedi §7.
- Lingua: **italiano** (messaggi, commenti nel codice, commit, PR, README).

## 3. Architettura (non romperla)

```
src/sim/     simulazione: SOLO interi, deterministica, nessun import da three/DOM
src/canon/   corporature canoniche (rig), pose, cottura hitbox
src/game/    render Three.js, input, touch, audio, menu, HUD, CPU
scripts/     bake hitbox, conversione GLB→JSON, script Blender
tests/       Vitest: sim, canon, ko, fuzz, soak (CPU contro CPU)
```

### Regole d'oro della simulazione
1. **Interi ovunque in `src/sim/`**: millimetri, frame (60 Hz), direzioni scalate di 1024.
   Niente `Math.random`, niente float, niente `Date.now`, niente iterazione su oggetti con ordine incerto.
   Caso serve? RNG intero con seme dentro lo stato.
2. **La sim non conosce la grafica**: `src/sim` non importa mai da `src/game`, `three` o il DOM.
   Il render legge lo stato; non lo scrive mai.
3. **Stesso input = stessa partita**, su ogni browser. Ogni modifica alla sim deve passare
   `npm test` (soak e fuzz compresi). Se cambia il comportamento, aggiorna i test con un motivo.
4. **Hitbox e hurtbox solo dalle ossa canoniche**, cotte con `npm run bake` in
   `src/sim/baked-hitboxes.json`. Dopo ogni modifica a pose/animazioni: rilancia il bake e committa il JSON.
5. **I lottatori sono dati**, non codice: una voce in `src/sim/roster.ts` (corporatura, statistiche,
   mosse). Niente `if (fighter.id === ...)` nella logica.

### Corporature e modelli
- Tre corporature (`src/canon/rigs/`): **umano** (biped), **dinosauro** (saurian), **quadrupede**.
  Una corporatura nuova = un file rig + pose + bake + test in `tests/canon.test.ts`.
- **I modelli degli utenti sono solo estetici** (GLB, anche generati con Meshy o simili): si
  agganciano alle ossa della corporatura, **non influenzano mai hitbox, peso o fisica**.
- Formato modello del gioco: un oggetto per osso, chiamato come l'osso, origine sul giunto, in posa di riposo.
- I GLB esterni vanno sempre validati/convertiti (Blender headless) prima di entrare nel gioco:
  scala, assi (Blender Z-su → glTF Y-su), numero di triangoli, nomi delle ossa.

## 4. Principi SOLID (applicati a questo progetto)

- **S, responsabilità singola**: un file = un compito. La sim calcola, il render disegna, l'input
  traduce tasti in `Input`, l'audio ascolta lo stato. Se un file supera ~400 righe o fa due cose, dividilo.
- **O, aperto/chiuso**: aggiungere un lottatore, una mossa, uno stage o una corporatura si fa
  **aggiungendo dati**, non modificando `step.ts`. Se per un personaggio nuovo devi toccare il
  motore, prima generalizza il motore.
- **L, sostituzione**: ogni corporatura rispetta lo stesso contratto (ossa, pose, hurtbox); il
  codice che usa un rig non deve sapere quale rig è. Stesso per le sorgenti di input
  (tastiera, gamepad, touch, CPU): tutte producono lo stesso `Input`.
- **I, interfacce piccole**: tipi stretti e specifici (`Stats`, `MoveSpec`, `FighterDef`), niente
  oggetti "dio". Chi ha bisogno solo della posizione non riceve tutto lo stato.
- **D, dipendenze invertite**: i moduli alti (sim, CPU) dipendono da tipi/interfacce, non da
  implementazioni concrete (Three.js, Web Audio, DOM). Il gioco collega i pezzi in `main.ts`.

Inoltre: niente duplicazioni (DRY) ma niente astrazioni premature; costanti con nome in
`constants.ts`, mai numeri magici nella logica; funzioni pure dove possibile.

## 5. Blender

- **Default: Blender headless nel container cloud**, senza toccare il PC di Salvatore:
  ```bash
  python3.13 -m venv /tmp/bvenv && /tmp/bvenv/bin/pip install bpy==5.3.1
  npx tsx scripts/rest-pose.ts
  /tmp/bvenv/bin/python scripts/blender/stage.py      # o fighters.py, beasts.py
  ```
- Ogni asset 3D è **generato da script** in `scripts/blender/` (riproducibile), esportato in
  `public/models/*.glb`. Funzioni comuni in `scripts/blender/common.py`. Niente modifiche a mano
  non riproducibili ai `.glb`.
- **Blender è installato anche sul PC Windows di Salvatore**, cartella di progetto
  `C:\Users\LMP\OneDrive\Documents\BroBrowlers`. Usalo solo se serve qualcosa che il container non
  ha (render pesanti, add-on, file .blend dell'utente), tramite sessione Remote Control:
  `blender.exe -b -P script.py` (trova il percorso con `where blender` o in
  `C:\Program Files\Blender Foundation\`). Mai lasciare file sparsi nella sua cartella.
- Per controllare un modello: renderizza un'anteprima PNG (Eevee/Workbench) e guardala prima di consegnare.
- Budget indicativo per il telefono: lottatore ≤ 15k triangoli, stage ≤ 40k, texture ≤ 1024 px.

## 6. Skill e strumenti utili

| Quando | Cosa usare |
|---|---|
| API di Three.js, Vite, Vitest, bpy | **Context7** (documentazione aggiornata) prima di scrivere codice |
| Vedere una scena/modello 3D al volo | MCP **Three.js 3D Viewer** (`show_threejs_scene`) |
| Avviare il gioco e fare screenshot | skill **run** (Playwright + Chromium già installati) |
| Prima di una PR | skill **code-review**; per pulizie **simplify** |
| Pubblicare la prova giocabile | strumenti **claude-artifacts** (vedi §7) |
| Arte generativa 2D (sfondi, effetti) | skill **algorithmic-art** / **canvas-design** |
| Asset dal PC di Salvatore | strumenti del dispositivo (cartella approvata sopra) |

Game design: controlla sempre frame data (startup / attivi / recupero), hitstun, knockback e KO%
con i test (`tests/ko.test.ts`) invece che a occhio.

## 7. Prova giocabile sul telefono (obbligatoria)

- Artifact: **https://claude.ai/artifact/SzTKQNK2eXuh12VTfurwRP**
- **Aggiornalo a ogni modifica visibile** del gioco: `npm run build:artifact`, poi ripubblica
  `dist/` (l'artifact non serve `.glb`: lo script li converte in `.json`). Se i modelli non
  cambiano basta ripubblicare `index.html` + JS.
- Prima di pubblicare, provalo in Chromium con viewport da telefono in orizzontale
  (es. 844×390, touch attivo): menu, partita, KO, controlli touch.
- Mobile first: 60 fps su un telefono medio, pulsanti touch grandi, niente hover, audio che
  parte solo dopo un tocco.

## 8. Flusso di lavoro Git

- **Altri thread lavorano in parallelo sul repo**: ogni thread usa il **suo branch** e apre una PR.
  Mai push su `main`, mai force-push su branch altrui. Prima di iniziare: `git fetch` e parti da `main` aggiornato.
- Prima di ogni PR: `npm run typecheck && npm test && npm run build` tutti verdi.
- Commit piccoli, messaggi in italiano che dicono il **perché**.
- PR: descrizione breve, cosa prova Salvatore sul telefono, link all'artifact aggiornato.
- Non committare `node_modules/`, `dist/`, segreti o file temporanei di Blender.

## 9. Comandi rapidi

```bash
npm install
npm run dev            # gioco in locale; /gallery.html?f=krag = galleria mosse con hitbox
npm test               # sim, canon, ko, fuzz, soak
npm run typecheck
npm run bake           # dopo modifiche a pose/animazioni
npm run build          # build statica in dist/
npm run build:artifact # build per l'artifact giocabile sul telefono
```
