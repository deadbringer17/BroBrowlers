# Arena • Kit autore 0.1

Prototipo basato su BroBrowlers, revisione 8fc62da. I file Blender funzionano in Blender 5.3.1. Il gioco attuale non importa ancora la scheda proposta.

Scegli un file Blender con un attacco di esempio a 60 fps.

| Corporatura | Ossa | Modello guida |
| --- | ---: | --- |
| Umanoide | 16 | [biped.blend](biped.blend) |
| Drago piccolo | 18 | [chibi.blend](chibi.blend) |
| Dinosauro | 19 | [saurian.blend](saurian.blend) |
| Quadrupede | 20 | [quadruped.blend](quadruped.blend) |

Consulta la [proposta di standard](STANDARD.md) per capire come funzionerebbe il caricamento.

## Prima prova in cinque minuti

1. Apri chibi.blend. Premi Spazio e osserva la zampata. Il marcatore Impatto indica il primo fotogramma attivo. Gli altri file mostrano il primo attacco della rispettiva corporatura.
2. Scegli la corporatura più vicina alla tua sagoma. Biped per un umanoide, saurian per un dinosauro, quadruped per un animale a quattro zampe, chibi per un piccolo bipede con coda. Non scegliere in base al solo aspetto della testa.
3. Per modellare, seleziona l'armatura e scegli Rest Position nelle proprietà dei dati dell'armatura. Il primo fotogramma è una guardia animata. Usa la posa di riposo come riferimento.
4. Adatta il modello alle articolazioni esistenti. In Blender usa metri, Z in alto e muso verso -Y. Piedi sul piano Z=0. Conserva nomi, gerarchia e posa di riposo. Applica scala e rotazione alla mesh prima di legarla. Seleziona mesh e poi armatura, Ctrl+P con pesi automatici. Correggi i pesi, limita a quattro influenze e normalizza.
5. Torna in Pose Position. Controlla da entrambi i lati la zampata, le dita, la coda e il contatto dei piedi. Un vertice che rimane fermo mentre il resto si muove segnala un peso da correggere.
6. Esporta una copia GLB con skin, Y in alto, materiali incorporati e animazioni disabilitate. Per la prima versione usa una sola mesh deformabile e un materiale. Il renderer corrente prende la prima SkinnedMesh. Conserva l'originale Blender.
7. model.glb è l'esempio compresso di Emberback. Lavora su una copia. Sul progetto corrente puoi confrontare le pose ufficiali nella pagina /gallery.html?f=ember del server di sviluppo. Per vedere un avatar esterno serve ancora integrarlo nel progetto.

## Cosa contengono i file

- I quattro JSON delle corporature riportano giunti e punte assoluti in millimetri, +Y alto, +Z avanti, +X sinistra del lottatore. body descrive la sagoma di collisione. Le animazioni elencate indicano disponibilità tecnica, non compatibilità con ogni comando.
- artiglio.json contiene una vera animazione del gioco. Pose locali in gradi XYZ, root in millimetri. A 60 Hz startup 4 indica il primo fotogramma attivo. Con active 3 si colpisce ai fotogrammi 4–6. Con recovery 9 si finisce al 15. Il centro segue la punta di handL e il raggio è 155 mm. La simulazione considera altezza e avanzamento sul piano di combattimento.
- crea.py e pose-demo.json rigenerano i quattro file con Python e bpy 5.3.1 dalla cartella del kit. Eseguili in una copia, poiché riscrivono i modelli guida.
- character.example.json propone una scheda con base completa e due scelte esplicite. Per illustrare il formato entrambe ripetono le scelte della base. catalogo-ember.example.json è un estratto descrittivo dei 25 slot di Emberback, non il database di bilanciamento. Gli ID versionati sono proposti. Non cambiare solo il nome della mossa per cercare di modificarne l'effetto.

## Contratto proposto per l'editor

Un autore sceglie corporatura e preset di combattimento compatibile. Può cambiare nome, modello e mosse scegliendo ID da un catalogo filtrato per comando, corporatura e versione. Le scelte mancanti vengono ereditate dal preset. L'editor mostra tutte le scelte risultanti e le salva con versioni bloccate. Se una mossa manca o è incompatibile, segnala il campo e offre sostituzioni.

Una variante estetica deve rispettare il punto di contatto, il tempo e il movimento consentito. Una nuova traiettoria richiede una nuova mossa. Il convertitore campiona a 60 Hz nello spazio canonico, rimuove lo spostamento globale e separa la fisica dalle pose. Deve tenere conto degli assi locali delle ossa Blender. Copiare direttamente gli angoli dei canali Blender produce pose errate. Per colpi diretti indica osso, finestra attiva e punto sul segmento. Per proiettili indica origine e fotogramma di emissione. Per prese e lanci indica aggancio e rilascio.

Prima della pubblicazione ricostruire sul server le tabelle di gioco da dati ammessi. Rifiutare codice, riferimenti esterni, valori non finiti, ossa mancanti, pesi non validi e versioni sconosciute. Verificare anche la resa dopo compressione. Mostrare al giocatore sagoma vulnerabile e zone d'impatto sovrapposte, comprese le mosse verso il basso, verso l'alto e all'indietro. Le prove contro CPU aiutano a trovare anomalie. Per il competitivo servono anche limiti alle combinazioni e partite tra persone.

## Prima milestone

Importare localmente questo esempio in un roster temporaneo senza modificare TypeScript, giocare contro il manichino e riesportare. Prova di accettazione: ricaricando il pacchetto con gli stessi input si ottengono gli stessi eventi di combattimento di Emberback. Rinominando handL si deve ottenere un messaggio preciso prima della partita.
