RELAIS

Pour les cours réels du CAC 40, des indices du monde (S&P 500, DAX, Nikkei, Chine, Inde…), des taux US, de l'or, du pétrole et du dollar.
Il sert aussi les prix des listes d'actions US, sans consommer de crédits Twelve Data.
Gratuit, 10 minutes, une seule fois.


1. CRÉER LE RELAIS

Le plus simple : menu « … » > Assistant de configuration. Il ouvre les bonnes pages Cloudflare et copie le code du relais pour vous.
Sinon, à la main :

1. Créez un compte gratuit sur https://dash.cloudflare.com/sign-up
2. Menu Compute (Workers) > Create > Start with Hello World > Deploy.
3. Edit code : effacez tout, collez le contenu du fichier relais/relais.js, puis Deploy.


2. LE BRANCHER

1. Copiez l'adresse affichée par Cloudflare (elle finit par .workers.dev).
2. Dans Quiet Chart : réglages > Données > Relais : collez, puis « Tester le relais » et « Enregistrer les réglages ».

« Relais trouvé » : c'est prêt.
L'adresse est gardée dans votre sauvegarde (roue dentée > Sauvegarde > Exporter), sauf si vous décochez la case.


METTRE À JOUR LE RELAIS

Quand Quiet Chart affiche « Relais à mettre à jour » : Cloudflare > Workers > votre relais > Edit code, effacez tout, recollez le nouveau relais/relais.js, puis Deploy.
L'adresse ne change pas.


EN CAS DE SOUCI

- Pas de cours : ouvrez votre adresse suivie de /ping dans le navigateur. Vous devez voir "ok":true.
- Autre appareil : importez votre sauvegarde, ou recollez l'adresse dans les réglages.
- Supprimer le relais : Cloudflare > Workers > votre relais > Settings > Delete.


ENGLISH

Free Cloudflare account > Workers > Create > Hello World > Deploy > Edit code > paste relais/relais.js > Deploy.
Copy the .workers.dev address into Quiet Chart: settings > Data > Relay, then "Test the relay" and "Save settings".
The address is saved in your backup file unless you untick the box.
