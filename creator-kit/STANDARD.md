# Arena • Proposta di standard per i personaggi

La versione 0.1 serve a discutere il formato e a preparare asset compatibili. Il gioco registra ancora i lottatori in TypeScript. I file Blender e le pose sono utilizzabili oggi.

## Un personaggio completo con poche scelte

Un autore sceglie una corporatura e un preset di combattimento, importa il modello e sostituisce le mosse che gli interessano. Il preset completa i 25 slot, incluse prese e proiezioni. L'editor mostra il risultato prima di salvare e mantiene la versione esatta di ogni dipendenza per poter riprodurre le partite.

Il primo pacchetto .arena potrebbe essere uno ZIP contenente [character.json](character.example.json) e [model.glb](model.glb). Il campo moves della scheda contiene le scelte per comando. Un ritratto e una cartella di animazioni originali potranno essere aggiunti in seguito. Il [catalogo di esempio](catalogo-ember.example.json) appartiene al gioco. L'autore fa riferimento agli ID che contiene.

## Come preparare le risorse

| Vincolo proposto | Motivazione |
| --- | --- |
| Una mesh deformabile e un materiale per il primo importatore | Il renderer corrente usa la prima SkinnedMesh |
| GLB in metri, Y verso l'alto e +Z in avanti | Conversione univoca in millimetri nella simulazione |
| Fino a quattro pesi normalizzati per vertice | Compatibilità con il percorso di esportazione usato da Emberback |
| Obiettivo di 15.000 triangoli, limite iniziale di 50.000 | Il modello di riferimento ne ha circa 45.000 |
| Texture consigliate da 1024 px, massimo 2048 px per lato, GLB fino a 8 MB | Soglie da verificare sui telefoni di riferimento |

Ogni famiglia conserva la propria posa di riposo. Un convertitore per scheletri esterni dovrà rimappare nomi, assi e proporzioni. Se il modello è privo di scheletro, l'editor potrà proporre articolazioni e permettere all'autore di correggerle prima di calcolare i pesi.

## Come creare una mossa

1. **Catalogo.** Filtrare per versione della corporatura, comando e comportamento. Una mossa di recupero deve garantire un modo per tornare sulla piattaforma.
2. **Animazione originale.** Partire dallo scheletro guida. Importare la sequenza a 60 Hz e mostrare le pose insieme alle zone di impatto. Nella simulazione attuale il combattimento avviene sul piano verticale. Lo spostamento laterale rispetto al lottatore non cambia la profondità di un colpo.
3. **Generazione assistita.** Tradurre una descrizione in pose e comportamenti consentiti. Applicare gli stessi controlli delle animazioni create a mano. Richiedere conferma visiva all'autore.

Il calcolo delle collisioni segue le ossa canoniche. Per esempio, allungare la coda della mesh non estende la portata del colpo. Cambiare la traiettoria che determina il contatto richiede una nuova mossa e una verifica di bilanciamento.

## Ordine di implementazione

1. Importatore locale e validatore condiviso. Verificare che un clone di Emberback riproduca gli stessi eventi a parità di input e che un osso mancante sia segnalato per nome.
2. Editor con manichino, anteprima fotogramma per fotogramma e prova contro la CPU. Verificare esportazione e reimportazione senza perdere le scelte.
3. Conversione delle animazioni e generazione assistita. Separare le partite libere da quelle competitive. Sperimentare un budget di 100 punti e misurare le combinazioni prima di fissare i costi.
4. Catalogo condiviso. Validare sul server in un processo isolato con limiti di memoria, tempo e dimensione decompressa. Accettare solo risorse interne al pacchetto e ricostruire le tabelle di combattimento prima della pubblicazione.
