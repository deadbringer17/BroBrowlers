# Arena · Cascate di Giada

La pagina iniziale propone una sfida a turni simultanei contro la CPU o una prova con bersaglio fermo.

1. Tocca una casella azzurra. Puoi muoverti fino a tre passi o uno solo se a inizio turno i due personaggi sono adiacenti. Puoi anche restare fermo.
2. Scegli una mossa. Il numero di caselle sul pulsante è la portata dal punto di arrivo. Tocca una casella arancione e verifica l’area rossa. Puoi cambiare mira o annullare prima di confermare.
3. Conferma per svelare il piano della CPU, già scelto a inizio turno. Il giallo indica la tua area, il rosso quella rivale e il viola la sovrapposizione. Entrambi avanzano di un passo alla volta. Se tentano di entrare nella stessa casella o di scambiarsi di posto, si fermano entrambi.
4. Le aree scelte restano fisse anche se il percorso viene bloccato. Dopo gli spostamenti, entrambi gli attacchi si risolvono nello stesso istante. Solo chi termina nell’area avversaria subisce danni. È possibile pareggiare per doppio KO.

Usa `node scripts/duel-offline.mjs` per generare il gioco a turni in `dist/Arena.html`. Il menu della versione web conserva anche il [duello in tempo reale](realtime.html).

## Duello in tempo reale

Con `npm run dev` apri la pagina iniziale e scegli Emberback o Fang. In Duello vince chi esaurisce la vita del rivale. In Allenamento libero la CPU rimane ferma. Dal menu puoi anche aprire la [scacchiera esplorabile](arena.html) e il [gioco classico](classic.html).

| Azione | Tastiera | Touch |
| --- | --- | --- |
| Movimento | WASD o clic su una casella | Joystick o tocco sulla griglia |
| Attacco rapido | J | Artiglio o Morso |
| Proiettile, 24 energia | K | Soffio o Ululato |
| Attacco in corsa, 36 energia | L | Carica o Balzo |
| Salta | Spazio | Salta |
| Aggrappati a una roccia o a un albero | F | Presa |
| Ruota la visuale | Q / E | Frecce curve |
| Pausa | Esc | II |

La mira si fissa sul rivale all'inizio dell'attacco. Schiva quando vedi il cerchio restringersi. Salta dopo la presa per salire sul rilievo. Le rocce offrono copertura, due cariche spezzano il ponte e il guado rallenta il passo.

La logica del duello in `src/duel/match.ts` usa passi di 1/60 s e coordinate 3D in metri. Riutilizza la griglia, i percorsi e le pose della scacchiera e le hitbox degli attacchi del gioco classico.

## Bro Browlers · Classico

Picchiaduro a piattaforme da browser, 1 contro 1. Butta l'avversario fuori dallo schermo:
più danni ha preso (la percentuale), più vola lontano. Tre vite a testa.

**[Arena Creator Kit 0.1](creator-kit/LEGGIMI.md)** · [Scarica lo ZIP](Arena-Kit-v0.1.zip?raw=1) · [Proposta di standard](creator-kit/STANDARD.md)

Apri uno dei quattro scheletri animati in Blender per creare il tuo modello. Il caricamento diretto di personaggi esterni è in fase di progettazione.

- **Simulazione** deterministica a 60 Hz, solo numeri interi (millimetri e frame): `src/sim/`.
- **Corporature canoniche** (`src/canon/rigs/`): umano (16 ossa), dinosauro (19), quadrupede (20), chibi (18).
  Ogni corporatura ha le sue animazioni; le hitbox vengono "cotte" dalle ossa con `npm run bake`
  → `src/sim/baked-hitboxes.json`. Un lottatore nuovo è una voce di dati in `src/sim/roster.ts`
  (corporatura, statistiche, mosse) più il suo modello Blender.
- **Lottatori**: Brace e Volt (umani), Krag (dinosauro, pesantissimo), Fang (lupo, tre salti), Emberback (draghetto).
- **Galleria di sviluppo**: con `npm run dev` apri `/gallery.html?f=krag` per vedere tutte le mosse
  di un lottatore al frame d'impatto, con le hitbox.
- **Grafica** in Three.js; lo stage e i lottatori sono modellati in **Blender** da script
  (`scripts/blender/`) ed esportati in `public/models/*.glb`.
- Si gioca da tastiera, gamepad o touch (telefono in orizzontale), contro la CPU (3 livelli) o in 2.

## Comandi

```bash
npm install
npm run dev        # gioco in locale
npm test           # test della simulazione e delle hitbox
npm run build      # build statica in dist/
npm run bake       # rigenera le hitbox dopo aver cambiato le animazioni
```

### Rigenerare i modelli Blender (facoltativo, i .glb sono già nel repo)

```bash
python3 -m venv /tmp/bvenv && /tmp/bvenv/bin/pip install bpy==5.3.1   # serve Python 3.13
npx tsx scripts/rest-pose.ts                                          # posa di riposo del manichino
/tmp/bvenv/bin/python scripts/blender/stage.py
/tmp/bvenv/bin/python scripts/blender/fighters.py
```

Un lottatore è un .glb con un oggetto per osso, chiamato come l'osso e con l'origine sul giunto,
modellato nella posa di riposo. Niente codice: il gioco muove i pezzi con le pose canoniche.

## Controlli

| Azione | Giocatore 1 | Giocatore 2 | Gamepad | Touch |
|---|---|---|---|---|
| Muoversi | A D | ← → | levetta | levetta |
| Abbassarsi / scendere dalla piattaforma | S | ↓ | giù | giù |
| Su (mira in alto) | W | ↑ | su | su |
| Salto (2 in aria) | Spazio o I | Numpad0 o / | A / Y | ⤒ |
| Attacco (direzione + attacco = mossa diversa) | J | Numpad1 o , | X | A |
| Speciale (su + speciale = recupero) | K | Numpad2 o . | B | B |
| Scudo (+ direzione = rotolata / schivata) | L o Shift sx | Numpad3 o Shift dx | dorsali | ◯ |

## Mosse

- **Attacco** da fermo (premuto più volte = combo), avanti, su, giù, in corsa e in aria (5 aeree).
- **Direzione già tenuta + attacco**: colpo normale (avanti, su, giù).
- **Colpo secco di direzione insieme ad attacco**: attacco smash; tenendo premuto attacco si carica (fino a +40% di danno).
- **Speciale**: da fermo, di lato, giù, su (recupero). Proiettili, cariche, contrattacco, picchiate.
- **Scudo + attacco**: presa. Attacco colpisce chi tieni, una direzione lo lancia (4 lanci).
- **Bordo**: cadendo vicino ci si aggrappa. Su = risali, salto, attacco, scudo = rotola, giù = lasciati cadere.
- **Su = salto** (come nel genere). Su + attacco insieme = smash in alto; su e poi speciale = recupero anche da terra.
- **Rientro**: dopo un KO si riappare su una piattaforma luminosa, invulnerabili; si scende toccando un comando.

## Proporzioni e ritmo

Stage largo circa 8 lottatori, zone di KO lontane, movimento veloce, salti alti più di due lottatori.
Gli smash non caricati mandano KO tra circa 110% e 165%, i colpi deboli oltre 200% (`tests/ko.test.ts`).
Ogni partita parte con 3, 2, 1, VIA!. Colpi forti: zoom rapido, scia di fumo, raggio di luce al KO.

## Regole

- Ogni colpo aggiunge percentuale; il knockback cresce con la percentuale.
- Fuori dalle zone di esplosione si perde una vita e si rientra dall'alto a 0%.
- Lo scudo si consuma e, se si rompe, si resta storditi.
- Lo stile è *ispirato* al genere dei picchiaduro a piattaforme: personaggi, grafica e nomi sono originali.
