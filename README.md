# Bro Browlers

Picchiaduro 3D 1v1 da browser con personaggi creati dagli utenti.

## Fase 0: capsule grigie

Due capsule, niente arte. Serve a una cosa sola: capire se **colpire è già piacevole**.
Se non lo è con le capsule, non lo sarà con i modelli.

```bash
npm install
npm run dev     # apri http://localhost:5173
npm test        # test della simulazione (senza browser)
npm run build
```

### Comandi

| | P1 | P2 |
|---|---|---|
| Muoversi | WASD | Frecce |
| Jab (alto) | U | Num4 |
| Pugno medio | I | Num5 |
| Calcio basso | J | Num1 |
| Calcio pesante (medio) | K | Num2 |

Gamepad: il primo è P1, il secondo P2 (croce o stick, X/Y/A/B).
Telefono: al primo tocco compaiono croce e 4 tasti per P1 (meglio in orizzontale).

P2 parte come **CPU**: si gioca subito da soli. Il tasto "P2" in alto (o **T**) passa a
umano, manichino fermo, guardia alta, guardia bassa.

- Avanti/indietro sono relativi all'avversario. **Indietro tenuto = parata**.
  In piedi pari alti e medi, giù+indietro pari i bassi (e gli alti ti passano sopra).
- Su/giù con un tap = **sidestep** (su = verso lo sfondo). Giù tenuto = accovacciata.
- **H** mostra/nasconde hitbox e hurtbox · **T** modalità di P2
- **P** pausa · **N** avanza di un frame in pausa · **R** reset

## Architettura

```
src/canon/  il MANICHINO UFFICIALE: scheletro canonico (1,80 m), animazioni con frame data canonici,
            cinematica e "cottura" delle hitbox. Usa float: gira solo offline e nel rendering.
src/sim/    logica di gioco, deterministica, nessuna dipendenza da Three.js o DOM
  baked-hitboxes.json  hitbox di ogni frame di ogni colpo, cotte dalle ossa (GENERATO: npm run bake)
  input.ts      input di un frame = bitmask di interi (direzioni relative al lottatore)
  moves.ts      dati di gioco dei 4 colpi (danno, stun, hitstop): qui si bilancia
  constants.ts  velocità, distanze, durate
  state.ts      stato della partita
  step.ts       step(stato, input) → eventi. Un frame a 60 Hz.
src/game/   tutto ciò che è browser: rendering, input (tastiera, gamepad, touch), HUD, CPU
src/main.ts loop a 60 Hz fisso con accumulatore, separato dal rendering
tests/      test della simulazione con Vitest
```

Regole della simulazione:

- **Solo interi**: millimetri e frame. Direzioni scalate di 1024. Niente `Math.sin/cos`:
  stessi input = stessa partita su ogni browser (base per replay e online).
- La simulazione usa **solo capsule e hitbox canoniche**, mai il modello dell'utente.
  In futuro le hitbox arriveranno dal manichino ufficiale, non dai modelli caricati.
- `startup` = numero del primo frame attivo (i10 = colpisce al frame 10).
- Hitstop: su contatto entrambi i lottatori si congelano; gli input premuti nel frattempo
  restano nel buffer (6 frame).
- Ogni partita registra gli input in `window.bro.replay`: è già un replay.

### Manichino e animazioni (inizio Fase 1)

1. Modifichi un'animazione in `src/canon/anims.ts` (pose per keyframe, rotazioni in gradi).
2. `npm run bake` ricalcola le hitbox dalle ossa e scrive `src/sim/baked-hitboxes.json`.
3. Un test fallisce se ti dimentichi il passo 2, e controlla che alti/medi/bassi
   abbiano l'altezza giusta all'impatto.

Il frame d'impatto della posa coincide con il primo frame attivo: frame data e animazione
non possono più divergere.

Fuori dalla Fase 0 per scelta: prese (dopo la Fase 1), salto, combo/cancel, modelli GLB.
