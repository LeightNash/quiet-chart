QUIET CHART

Des graphiques boursiers gratuits et épurés, inspirés de TradingView.
Pas de compte, pas de pub, pas de traceur. Tout se passe dans votre navigateur.

(English summary at the bottom.)


DÉMARRER

- En ligne : https://leightnash.github.io/quiet-chart/ (ordinateur ou téléphone).
- Sur votre ordinateur : téléchargez le dossier sur https://github.com/LeightNash/quiet-chart (Code > Download ZIP), décompressez-le et ouvrez index.html.

Au premier lancement, un assistant vous guide : importer une sauvegarde, puis la clé Twelve Data et le relais, avec les liens vers les bonnes pages et une vérification immédiate. Tout est facultatif : la crypto marche tout de suite. Vous retrouvez l'assistant dans le menu « … ».

Installer l'appli (Chrome ou Edge) : quand la page est ouverte depuis le site en ligne ou avec « Lancer Quiet Chart.bat », un bouton Installer apparaît en haut à droite (ou dans le menu « … »). Quiet Chart a alors son icône sur le bureau et sa propre fenêtre. Ouvert en double-cliquant sur index.html, le navigateur ne propose pas l'installation.


AVOIR LES VRAIS COURS

- Crypto (Bitcoin, Ethereum et 18 autres) : rien à faire. En direct.
- CAC 40 et ses valeurs, indices du monde, or, pétrole, dollar, taux US : il faut le relais. Différé de 15 min environ (taux 2 et 20 ans : une valeur par jour).
- Actions US, ETF, forex : il faut la clé Twelve Data. Graphe mis à jour de 1 à 15 min selon le réglage.

Sans clé ou sans relais, ces marchés affichent des cours fictifs.
La pastille en haut à droite dit toujours ce que vous voyez.

Le relais (gratuit, 10 minutes, une seule fois)
C'est un petit programme que vous installez sur votre compte Cloudflare gratuit. Il va chercher les cours sur Yahoo pour vous.
L'assistant (menu « … ») donne les liens et copie le code pour vous. Mode d'emploi détaillé : fichier RELAIS.md.

La clé Twelve Data (gratuite)
1. Créez un compte sur https://twelvedata.com/register (sans carte bancaire).
2. Copiez votre clé sur https://twelvedata.com/account/api-keys
3. Collez-la dans l'assistant (menu « … ») ou dans roue dentée > Données réelles.

L'offre gratuite donne 800 crédits par jour. Quiet Chart les répartit tout seul et affiche dans les réglages ce que vous consommez par heure. Le compteur du jour est dans la pastille en haut à droite.
Rien n'est consommé quand la fenêtre est cachée ou le marché fermé.


VOS DONNÉES

Vos listes, dessins, alertes et réglages restent uniquement dans votre navigateur. Il n'y a ni compte ni serveur. Donc :
- vider les données de navigation, ou utiliser la navigation privée, efface tout ;
- un autre navigateur ou un autre appareil repart de zéro.

Sauvegarde automatique : une fois par semaine, Quiet Chart enregistre toute votre configuration sur votre ordinateur.
- Chrome ou Edge : au premier rappel, choisissez un dossier. Le fichier quiet-chart-sauvegarde.json y est ensuite mis à jour chaque semaine. Si le navigateur redemande l'autorisation, un rappel en bas à droite propose un bouton Sauvegarder.
- Autres navigateurs : un fichier daté arrive dans vos téléchargements.
- La page doit être ouverte : la sauvegarde se fait à l'ouverture, ou au fil de l'eau si la page reste ouverte.
- Réglages : roue dentée > Sauvegarde (activer ou couper, changer de dossier, Sauvegarder maintenant).

Sauvegarde à la main : roue dentée > Sauvegarde > Exporter.
Pour restaurer ou passer sur un autre appareil : Importer, puis choisissez le fichier. L'import remplace la configuration actuelle.
La sauvegarde contient aussi votre clé Twelve Data et l'adresse de votre relais (case cochée par défaut) : plus rien à recoller sur un autre appareil. Gardez alors ce fichier pour vous. Décochez la case si vous voulez le partager.

Le bouton Importer accepte aussi une liste exportée de TradingView (fichier .txt).


BON À SAVOIR

- Clic droit partout : sur le graphique (alerte, ligne, arborescence des objets), sur un dessin, sur un indicateur, sur un symbole d'une liste.
- Chercher un symbole : tapez une lettre n'importe où.
- Mesurer : Maj + clic sur le graphique.
- Les raccourcis sont ceux de TradingView, modifiables dans les réglages.
- Les alertes ne sonnent que si la page est ouverte, même en arrière-plan. Navigateur fermé, rien ne se passe.
- L'onglet IA prépare une question sur l'actif affiché et l'ouvre dans Claude, ChatGPT ou Perplexity, avec votre propre compte. Rien ne passe par ce site.


MODIFIER L'OUTIL AVEC VOTRE IA

Pas besoin de savoir coder.
1. Téléchargez le dossier et faites-en une copie : c'est votre retour arrière.
2. Ouvrez le dossier avec Claude (application de bureau ou Claude Code) et demandez en français, par exemple : « Ajoute l'indicateur MACD ».
3. L'IA lit le fichier CLAUDE.md, qui lui explique comment l'outil est construit.

Astuce (Windows) : double-cliquez sur « Lancer Quiet Chart.bat » pour ouvrir la page à l'adresse http://localhost:8000. Votre IA peut alors la tester dans le navigateur.
Cette adresse a ses propres réglages : importez-y votre sauvegarde une fois.


CRÉDITS ET LICENCE

- Graphiques : Lightweight Charts de TradingView, licence Apache 2.0 (https://github.com/tradingview/lightweight-charts). La mention en bas de la page est obligatoire : ne la retirez pas.
- Cours : Binance, Yahoo Finance (via votre relais), Twelve Data, Trésor américain.
- Licence de ce projet : MIT (fichier LICENSE), par LeightNash.


ENGLISH SUMMARY

Free, clean market charts inspired by TradingView. No account, no ads, no trackers.

- A setup assistant opens on first launch (also in the « … » menu): import a backup, add your free Twelve Data key and relay, each checked on the spot.
- Install it as an app from Chrome or Edge (Install button) when opened from the website or with « Lancer Quiet Chart.bat ».
- Crypto works out of the box.
- Indices, CAC 40, commodities and US rates need your free relay (see RELAIS.md).
- US stocks, ETFs and forex need a free Twelve Data key (gear icon > Real data).
- Without them, those markets show sample prices.
- Your data stays in your browser. It is backed up automatically once a week to a folder you choose (Chrome, Edge) or to your downloads. Use gear icon > Backup > Export / Import to back up by hand or move it. Your key and relay are included unless you untick the box: keep that file private.
- Alerts only fire while the page is open.
- Customize it with an AI: open the folder with Claude and ask in plain words. CLAUDE.md explains the code.
- Online: https://leightnash.github.io/quiet-chart/ - Code: https://github.com/LeightNash/quiet-chart
- Charts by TradingView Lightweight Charts (Apache 2.0): keep the attribution at the bottom of the page.
- License: MIT, by LeightNash.
