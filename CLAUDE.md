# CLAUDE.md : guide pour l'IA qui modifie cet outil

Tu aides un utilisateur, souvent **non développeur**, à modifier « Quiet Chart », une alternative gratuite et épurée à TradingView. Lis ce fichier en entier avant de toucher au code.

## Comment travailler avec l'utilisateur

- Explique simplement, sans jargon. Propose un plan court avant de coder.
- **Avant de modifier, vérifie qu'une copie de sauvegarde du dossier existe** (ou un commit git). Sinon, propose d'en faire une.
- Avance par petites étapes et fais tester après chacune : « rouvre `index.html` et essaie X ».
- Après un changement, lance les tests s'ils sont installés (voir « Tests »), sinon dis précisément quoi vérifier à la main.
- Ne présente jamais comme sûr ce que tu n'as pas vérifié.

## Règles à ne jamais casser

1. **Zéro coût, zéro serveur.** Des fichiers statiques seulement (HTML, CSS, JS). Pas de backend, pas de base de données, pas de service payant.
2. **Aucune donnée de l'utilisateur ne part vers un serveur du projet.** Tout est stocké dans le `localStorage` du navigateur. La clé Twelve Data et l'adresse du relais appartiennent à l'utilisateur : elles ne vont que dans son navigateur et, s'il le choisit, dans son fichier de sauvegarde.
3. **Pas de pub, pas de traceur, pas de statistiques.**
4. **Bilingue.** Tout texte affiché passe par `js/i18n.js` et doit exister en `fr` **et** en `en`. Pas de texte en dur dans le HTML généré.
5. **Pas de framework ni de bundler.** Scripts classiques chargés dans l'ordre par `index.html`. Pas de `npm run build`.
6. **Bibliothèque de graphiques figée** : Lightweight Charts **5.0.8** (CDN unpkg). Ne change pas de version sans tester. **Garde la mention « Charts by TradingView Lightweight Charts™ » avec son lien vers tradingview.com** (en bas de la page, `footer .attr`) : c'est l'attribution exigée par la licence Apache 2.0, qui remplace le logo sur les graphiques (`attributionLogo:false`). Si tu la retires, remets `attributionLogo:true`.
7. **La sauvegarde reste compatible** (voir « Stockage et sauvegarde »).
8. Pas de conseil d'achat ou de vente, nulle part.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page (en-tête, barre d'outils, zone des graphes, panneau de droite, écran des réglages `#settings`, boîte de dialogue). Charge les scripts dans l'ordre. |
| `css/style.css` | Tous les styles. Thème en haut : variables `--bg`, `--ink`, `--line`, `--acc`… Mode clair via `:root[data-mode=light]`. Mobile : `@media (max-width:820px)`. |
| `fonts/` | Police Inter (un fichier par alphabet) et sa licence `OFL.txt`, à garder avec elle. Déclarée en haut de `css/style.css`. Ne pas la recharger depuis Google Fonts : Google verrait l'adresse IP des visiteurs. |
| `js/i18n.js` | `T.fr` et `T.en` : tous les textes. |
| `js/data.js` | Vraies données. `DATA.src(n)`, `DATA.history(n,sec)`, `DATA.live(n,sec,cb)`, `DATA.tickers(noms,cb)`. Binance (crypto, sans clé) : historique par l'API WebSocket `wss://ws-api.binance.com` (l'API REST est bloquée par le CORS dans le navigateur), direct par `wss://data-stream.binance.vision`, historique d'avant Binance complété par Yahoo via le relais. Twelve Data (`TD`) : actions US, ETF, forex, clé perso dans `localStorage['qc-tdkey']` (hors préfixe `gm2-` : exportée seulement dans `secrets` si l'utilisateur coche la case), file d'attente `TD.call` limitée à 7/min et 790/jour (`qc-tdday`), historique demandé au maximum (`outputsize=5000`, même coût : 1 crédit par symbole), profils `TD.PROF` (rt, act, bal, eco) et mode auto `TD.plan()`, prix des listes mémorisés dans `qc-tdq`, rien le week-end ni page cachée ; au retour sur la page, `onShow()` rattrape tout de suite. `tests/budget.test.js` mesure la consommation en temps accéléré : à relancer après toute modification de `data.js`. Pour un nouveau fournisseur, ajouter ses symboles ici ; le reste de l'app ne change pas. Tests : `tests/mock-binance.js` simule les réponses (pas de réseau). |
| `relais/relais.js` | Relais Cloudflare Worker de l'utilisateur, version 2 : Yahoo (CAC 40, indices du monde, taux, or, pétrole, actions US pour les listes) et `/t` (taux officiels du Trésor US, CSV). Toute évolution du relais : augmenter `VERSION` et prévenir l'utilisateur de le recoller. Yahoo refuse le CORS : le relais ajoute l'en-tête. Routes `/ping`, `/c` (bougies, réponse Yahoo brute), `/q` (derniers cours, 45 max). N'accepte que les indices `^…` et les actions européennes (liste blanche). Testé par `tests/relais.test.js`. Côté app : `YH` dans `data.js`, adresse dans `localStorage['qc-relay']` (même règle d'export que la clé). Si Yahoo change son format, adapter `YH.bars()` et le relais. Pièges Yahoo gérés dans `data.js` : `range=max` dégrade en bougies de 1 ou 3 mois (l'hebdo vient donc de 10 ans de journalier regroupé, le mensuel retombe sur 10 ans si besoin) ; la bougie du jour peut arriver sans clôture (complétée par `meta.regularMarketPrice`) ; une bougie de clôture décalée (17h30 à Paris) est rangée par `aggregate()`/`bucket()` (semaine du lundi, mois du 1er). |
| `js/data.js` (suite) | Profondeur : `DATA.canOlder()` / `DATA.older(n,sec,premier)` (Binance, unités sous le jour ; au jour et plus tout est chargé au départ). Direct : aucune bougie ne doit manquer. Binance redemande les bougies ratées après une reconnexion (`lost()` si la coupure dépasse 10 000 bougies : rechargement), Yahoo et Twelve Data redemandent depuis la dernière réception (Yahoo : `1d` ne contient que la séance du jour, donc `5d` dès 5 minutes sans réponse). Yahoo demande la plus longue période permise par unité (`YH.range`). |
| `js/symbols.js` | `U` (actifs connus : prix de départ fictif, volatilité, décimales, source), `NAMES` (noms lisibles, utilisés par la recherche), `NAMES_EN` (ceux qui changent en anglais ; afficher un nom avec `nom()` de `app.js`), `DEFL` (listes par défaut). |
| `js/app.js` | Toute la logique (carte ci-dessous). |
| `tests/*.test.js` | Tests automatiques Playwright. |

Les trois scripts partagent la même portée globale : `app.js` utilise directement `T`, `U`, `NAMES`, `NAMES_EN`, `DEFL`.

## Carte de `js/app.js`

Cherche ces titres de section (commentaires `/* … */`) :

| Section | Contenu |
|---|---|
| (début) | Préférences par défaut `DEFP`, indicateurs par défaut `DEFI`, état global (`cur` = actif affiché, `tf` = unité en secondes, `data` = bougies du graphe principal), `store` (lecture et écriture du `localStorage`), `gen()` (génère les bougies fictives) |
| Graphique | `chart` (graphe principal), `skin()` (applique thème, réglages, fuseau), `makeMain()` (série bougies, barres ou ligne), `load()` (recharge tout pour `cur`/`tf`) |
| Profondeur | `loadOlder()` : quand on approche de la 1re bougie (défilement à gauche), charge la suite sans déplacer la vue, une demande à la fois, jusqu'au début de la source ou `MAXB` (20 000 bougies). `older=null` à chaque changement d'actif ou d'unité. `cmpSet()` / `cmpFill()` : une comparaison remonte aussi loin que le graphe principal, jamais plus. |
| Indicateurs | `buildInd()` (crée les séries), calculs `maOf`, `emaOf`, `ichiOf`, `rsiOf`, `stOf`, `vwapOf`, `ndays()` (débuts de séance). Clés `ma0`, `ema1`, `ichi`, `nday`… via `indCfg()`, `indOn()`, `indName()`. Visibilité par unité : `vis` + `visOK()` + `visDlg()`. Clic droit : `indCtx()` (légende) et `indHit()` (courbe sous la souris). Ordre devant/derrière : `ZORD` + `applyOrder()`, arborescence `objTree()` |
| Comparaison | `CMP` (symboles comparés), `buildCmp()`, passage de l'échelle en % |
| Dessins | Calque `<canvas>` au-dessus du graphe, conversions de coordonnées, `hit()` (sélection), `drawOne()` (rendu de chaque type), gestion souris, historique annuler/rétablir |
| Alertes | `addAlert()`, `checkAlerts()`, `toast()`, sons `SND` |
| Panneau de droite | Listes de suivi (sections = éléments commençant par `§`, tri mémorisé par liste dans `l.sort`, sections repliées dans `l.closed`), `rowMenu()`/`secMenu()` (clic droit), bouton + = `symSearch()` et onglet Alertes. Pas d'onglet IA : il a été retiré à la demande de l'auteur, ne pas le remettre sans qu'il le demande. Largeur réglable (`#split`, `gm2-sw`) |
| Barres et menus | Barre de gauche `tools()` (ordre `TORD`), menus déroulants, `bar()` (en-tête) |
| Boîte de dialogue générique | `openDlg()`, réglages des indicateurs `indDlg()`. Une seule fenêtre à la fois (page derrière `inert`). Mêmes lignes et commandes que les réglages (`sRow`, `sSw`, `sBtn`, classe `sbtn`). Les changements s’appliquent tout de suite : le bouton du bas dit « Fermer » |
| Réglages (écran à la place du graphique) | `openSettings(rubrique, champ)`, `drawSettings()`, `saveSettings()`, `closeSettings()` ; rubriques `SECS`. Rien n’est écrit avant « Enregistrer les réglages » (les raccourcis passent par le brouillon `KB`). Tester le relais, écouter le son, choisir le dossier, sauvegarder, exporter et importer agissent tout de suite. Le graphique reste dessous, masqué (`body.cfg`). |
| Sauvegarde | `cfgDump(withKeys,typed)` (export ; `withKeys` ajoute `secrets` ; `typed` prend ce qui est affiché dans les champs des réglages, même non enregistré, sans rien écrire), `importText()` (import config ou liste TradingView), profils d'affichage `PRF` (`qc-prof`) |
| Notifications, fuseau horaire | `notifyBg()`, `dtf()`, `locOpts()`, `tickFmt()`, `clock()` |
| Graphes multiples | `LAY` (1, 2, 2h, 4), `SUBS`, `loadSub()`, `swapSub()`, `setLay()`, bouton `#layb` en haut |
| Chargement des vraies données | `goReal()` : erreurs → `noData()` (message au centre, pas de fausses bougies) et nouvel essai automatique ; compte à rebours de séance `closeIn()` |
| Glisser-déposer | `sortable()` pour réordonner en-tête, barre de gauche et listes |
| Raccourcis | `DEFK` (raccourcis par défaut), `ACT` (actions), `combo()` |
| Direct simulé | `tick()` toutes les secondes : fait bouger les prix fictifs, met à jour graphes, indicateurs, alertes, listes |

## Concepts clés

### Coordonnées des dessins
- Un dessin est stocké en **temps + prix**, jamais en pixels : `{type, pts:[{t, p}], c: couleur, …}`. `t` en secondes Unix, `p` en prix. `null` si sans objet (ligne horizontale : `t:null`).
- Conversions : `t2x()` / `x2t()` (temps vers pixels et inverse), `p2y()` / `y2p()` (prix vers pixels et inverse), `box()` (zone du graphe principal, sans les échelles). Elles marchent en échelle normale, log et %.
- Le temps suit les **vraies bougies** (`tIdx()` / `iTime()`) : nuits, week-ends et fériés sont sautés comme sur le graphe. Ne remplace jamais par un calcul `temps / durée de bougie`, faux dès qu'il y a des trous.
- Les dessins sont rangés **par symbole** : `DR[symbole]`. `D` = dessins de l'actif affiché.
- **Texte toujours en HTML, jamais `fillText` sur le canvas** : sur Windows, le texte du canvas est flou. Utilise `lab({x, y, txt, fg, bg, ax, ay})` : les libellés sont posés dans `#labs` à chaque image.

### Ajouter un outil de dessin
1. Ajoute `['clé', '<path…/>']` dans `DRAW` (icône SVG 24×24). S'il va dans le menu dépliant, ajoute la clé dans `DRAWF`, sinon dans `TDEF` (barre de gauche).
2. Création : dans le gestionnaire `pointerdown` du calque (`if(tool==='…')`). Utilise `done(objet)` pour enregistrer (cela sélectionne l'objet et crée un point d'annulation).
3. Rendu : un `case` dans `drawOne()`.
4. Sélection : un cas dans `hit()`. Poignées : `HN()`.
5. Textes : `tools.clé` et `hint.clé` dans les **deux** langues de `i18n.js`. Raccourci éventuel : `DEFK` + `ACT` + `act.clé`.

### Ajouter un indicateur
1. Valeur par défaut dans `DEFI`, et ligne de fusion après le chargement (`IND.x={...DEFI.x,...IND.x}`) pour les anciens utilisateurs.
2. Calcul (fonction pure sur `data`) + création de la série dans `buildInd()` avec `if(indOn('x'))` et `add(type, options, fenêtre, fonction)._k='x'`. Fenêtre 0 = graphe principal, `pane++` = fenêtre en dessous.
3. Clé dans `indCfg()`, `indName()`, `indKeys()` ; ligne dans `indMenu()` (dans la bonne rubrique), réglages dans `indDlg()`, ligne dans `legend()`.
4. Textes dans `i18n.js`.

### Ajouter un réglage
`DEFP` (valeur par défaut) > ligne dans la bonne rubrique de `drawSettings()` (`sRow`, ou `sSw` pour un interrupteur) > lecture dans `saveSettings()` (listes `CHKS` et `NUMS` pour une case ou un nombre) > effet dans `skin()` > textes dans `i18n.js`. Ne rien écrire au changement du champ : seulement à l’enregistrement. Interrupteur : `<input type="checkbox" class="tg">` avec un libellé lié.

### Historique (annuler / rétablir)
`snap()` après chaque modification **terminée** de dessins ou d'alertes. `undo()` / `redo()` restaurent `D` et `ALS`. L'historique repart à zéro quand on change d'actif.

### Graphes multiples
Volontairement simples : seul le graphe principal (`#cell0`) a dessins, alertes, indicateurs et comparaison. Les secondaires (`SUBO`) n'ont que bougies, symbole et unité. Garde cette séparation : c'est ce qui évite les bugs d'alignement.

## Appli installable et écran d'accueil

- `manifest.webmanifest` + `icons/` + `sw.js` : Quiet Chart s'installe depuis Chrome/Edge (http ou https seulement, jamais en `file://`). `sw.js` sert les fichiers du site en « réseau d'abord » (une modification se voit tout de suite) avec copie locale de secours, et garde la bibliothèque de graphiques en copie locale. Les cours ne passent jamais par le service worker. Si tu ajoutes un fichier au site, ajoute-le à `SHELL` dans `sw.js` et change `CACHE` (`quiet-chart-v2`…).
- Bouton `#instb` (et entrée du menu « … ») : n'apparaît que sur l'événement `beforeinstallprompt` ; `installApp()`.
- `welcome()` : assistant de configuration, ouvert au premier lancement (`FIRST` = ni `qc-welcome` ni `gm2-lists`) et depuis le menu « … ». Liens dans `LNK`. La clé est vérifiée par `api_usage` (0 crédit), le relais par `YH.ping()`. « Copier le code » lit `relais/relais.js` (marche en http, pas en `file://` : on indique alors le fichier). Dans les tests, `mock()` marque l'accueil comme déjà vu.

## Stockage et sauvegarde (important)

Clés `localStorage` préfixées `gm2-` (exportées) :
`lists`, `list`, `draw`, `alerts`, `ind`, `prefs`, `keys`, `tord`, `hord`, `tfl`, `tf`, `sym`, `lay`, `subs`, `cmp`, `lang`, `mode`, `lastDraw`, `lastIcon`, `zord`, `sw`, `bsec`, `lv` (version des migrations ; `lsort` a été remplacé par `l.sort` dans chaque liste).

Clés `qc-` (jamais dans `data`) : `qc-tdkey` (clé), `qc-relay` (relais), `qc-welcome` (accueil déjà vu), `qc-abk` (sauvegarde auto), `qc-tdday`, `qc-tdq`, `qc-yq` (compteurs et prix mémorisés), `qc-prof` (profils, exportés à part).

Sauvegarde automatique hebdomadaire : module `ABK` dans `app.js`, réglage dans `qc-abk` (`on`, `last`, `dir`). Chrome/Edge : File System Access API, dossier choisi une fois et gardé dans IndexedDB (`quiet-chart` > `kv` > `dir`), fichier `quiet-chart-sauvegarde.json` réécrit chaque semaine ; sans dossier, accès expiré ou écriture ratée : téléchargement d'un fichier daté, comme sur les autres navigateurs. Jamais de rappel ni de message : seuls les boutons des réglages peuvent demander le dossier ou l'autorisation. Vérifiée 4 s après l'ouverture, puis toutes les heures. Contenu = `cfgDump()`, avec `secrets` si la case de la clé est cochée. Dans les tests, `mock()` coupe la sauvegarde auto (sauf `o.abk`).

Format d'export : `{ "app": "graphes", "v": 1, "at": "<date ISO>", "data": { "<clé sans préfixe>": <valeur>, … }, "profiles"?: …, "secrets"?: { "tdkey", "relay" } }`. `secrets` n'est écrit que si la case « Inclure ma clé… » est cochée (cochée par défaut) ; l'import le restaure. Ne mets jamais `secrets` dans les profils.

- **Ne renomme pas une clé** sans écrire une migration au chargement : les sauvegardes des utilisateurs doivent rester importables.
- Si le format change vraiment, passe `v` à 2 et garde la lecture de `v: 1`.
- Une nouvelle donnée persistante doit être ajoutée dans `cfgDump()` pour être exportée.
- Import TradingView : fichier `.txt` de symboles `BOURSE:SYMBOLE` séparés par des virgules, sections en `###`. La table `ALI` traduit les noms TradingView (`SPX` > `US500`…).

## Données

Sources : Binance (crypto, sans clé), Yahoo via le relais de l'utilisateur (CAC 40, indices, or, pétrole, dollar, taux US, prix des listes d'actions US), Trésor US via le relais (taux 2 et 20 ans, journalier seulement), Twelve Data avec la clé de l'utilisateur (graphes des actions US, ETF, forex). `DATA.src(n)` choisit la source. Sans clé ou relais, `gen()` crée des bougies **fictives** (signalées par la pastille) et `tick()` les fait vivre. Les sources affichées par marché sont dans `src` de `i18n.js`.

## Pièges déjà rencontrés

- Un `<canvas>` en `position:absolute; inset:0` ne s'étire pas : il faut `width:100%; height:100%`, sinon les dessins sont décalés sur les écrans haute résolution.
- Après un `innerHTML` qui reconstruit un bouton, ne réutilise pas l'ancienne référence (sa position vaut 0) : re-cherche l'élément.
- `chart.priceScale('left').width()` lève une erreur juste après l'activation de l'échelle gauche : garde le `try`.
- Les menus se ferment sur `pointerdown` hors du menu et hors de leur bouton d'ouverture (liste `TOG`). Un bouton qui ouvre un menu doit être ajouté à `TOG`, sinon il le referme aussitôt.
- Donne le focus aux champs de recherche **immédiatement**, sinon les premières lettres tapées partent ailleurs.
- Dans l'aperçu claude.ai, la page tourne dans un bac à sable : téléchargements, notifications et appels réseau vers d'autres sites y sont bloqués. Ce n'est pas un bug du code : teste en local ou sur le site publié.
- Pour tester avec un navigateur piloté par une IA, une page `file://` ne s'ouvre pas : lance `Lancer Quiet Chart.bat` (serveur `serveur-local.ps1`, http://localhost:8000).
- Les séparateurs entre volets du graphe ont un z-index élevé : les menus (`.menu`, `.fly`, `.dlg`) doivent rester au-dessus.
- `openDlg()` remet `#df.onclick` à zéro : une boîte qui écoute les clics doit l'installer après `openDlg()`.
- Windows signale la page comme cachée quand la fenêtre est recouverte : les sources par minuterie se mettent en pause (voulu, pour les crédits).

## Tests

Prérequis une seule fois, dans le dossier du projet :
```
npm install
npx playwright install chromium
```
Lancer :
```
npm test
```
Chaque test affiche `PASS` ou `FAIL` puis un total. Tout doit être en `PASS`. Des captures d'écran sont enregistrées dans `tests/captures/` pour vérifier le rendu.

- `base.test.js` : unités de temps, indicateurs, tous les dessins, annuler et rétablir, clic droit, alertes, mesure, icônes, raccourcis, listes et sections, recherche, réglages, mémoire après rechargement, mobile.
- `indic.test.js` : EMA, Ichimoku, nouvelle séance, visibilité par unité, menus clic droit, arborescence, copier-coller, mise en page adaptative.
- `multi.test.js` : graphes multiples, zoom, alignement, fuseau, export et import, import TradingView, menu mobile.
- `compare.test.js` : comparaison, bandeau du graphe principal, débordement des réglages.
- `data.test.js`, `cac40.test.js`, `relais.test.js`, `golive.test.js` : vraies sources simulées (`mock-binance.js`), relais, bouton de retour au dernier cours.
- `historique.test.js` : défilement vers le passé (position gardée, fin, limite, échec, changement d'actif), coupures du direct, export des champs affichés.
- `budget.test.js` : consommation de crédits Twelve Data en temps accéléré.
- `accueil.test.js` : écran d'accueil (clé, relais, import), appli installable, couleurs des bougies.
- `pannes.test.js` : essais automatiques puis bouton « Réessayer », ménage des copies hors ligne (`sw.js`).
- `profils.test.js`, `tour.test.js` : profils, sauvegarde avec ou sans clé, sauvegarde automatique (dossier simulé), parcours complet.

Quand tu ajoutes une fonction, ajoute au moins un test qui l'utilise comme un humain (clics, touches) et vérifie qu'aucune erreur JavaScript n'apparaît.

## Style

- Commentaires courts, en français.
- Textes de l'interface : phrases simples, majuscule seulement en début de phrase, pas de tirets cadratins.
- Garde l'interface épurée : avant d'ajouter un bouton visible, demande-toi s'il peut aller dans un menu, un clic droit ou les réglages.
