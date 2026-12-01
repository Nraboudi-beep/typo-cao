# Typo Cao — consignes pour Claude

Catalogue de typographies de **Yuan Cao** (créatrice des lettres), construit par **Nizar** (développeur, sous Windows) comme cadeau. Les clients composent un prénom avec les lettres de Yuan, l'animent sur leur vidéo, et envoient une demande de devis. Yuan gère tout depuis son **atelier**.

Typo Cao fait partie de **L'Atelier de Demain (A2D)**, la chaîne de production des outils de Nizar — pas seulement la réparation. **Ne jamais modifier le dépôt `atelier-de-demain` ni ses services.**

## Conversation

- On parle **français**, on tutoie Nizar. Yuan lit le français et le chinois.
- Commandes à faire lancer par Nizar : **une seule ligne par commande**. Les blocs multi-lignes et les heredocs se découpent dans son terminal (lignes avalées, `nano` ouvert sans enregistrer).
- Vérifications qui répondent un mot (`IDENTIQUE` / `PROBLEME`) plutôt qu'une sortie à interpréter.
- **Jamais** de secret (clé, mot de passe, jeton) affiché ou collé dans la conversation : on les génère et on les pose directement dans les fichiers (`sed`, `printf`, `openssl rand -hex 32`).
- Aucun pistage ni identification de visiteurs (position tenue : seul un juge peut identifier quelqu'un).

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Site public : éditeur vidéo + catalogue + devis. Moteur unique `dessinerScene` (scène = aperçu = vidéo fabriquée). |
| `i18n.js` | Textes du site : **fr, zh, en, ar** (271 clés alignées). L'arabe met la page en `dir=rtl`, sauf la scène, la timeline, les matières et le champ du prénom (alphabet latin). |
| `admin.html` | Atelier de Yuan (onglets : Accueil, Contacts & tarifs, Collections, Matières, Revues, Vidéos, Courrier, Avis). |
| `i18n-atelier.js` | Textes de l'atelier : **fr, zh**. Préfixes pris : `co.` = collections, `cr.` = courrier, `ap.` = appareils, `porte.` = connexion. Vérifier qu'un préfixe est libre avant d'en créer un. |
| `courrier-atelier.js` | Onglet Courrier (parle au service `courrier`, dépôt séparé). |
| `ui.css` / `ui.js` | Système de contrôles commun : tous les boutons et champs ont la même hauteur et le même rayon. Attention : il habille **tout** `button` en crème sur doré — une ligne de liste en `<button>` doit reprendre `color:var(--fg)`. La classe `.f` est déjà prise par les étiquettes de champ. |
| `nouveautes.json` | Journal montré à Yuan à sa connexion. **Chaque livraison qu'elle verra y ajoute une entrée fr + zh.** |
| `serveur/server.js` | Serveur Node sans dépendance (VPS). |
| `tests/` | Tests de bout en bout. |

## Publier

On travaille sur la branche **`typo-cao`** ; **`main`** est tenue identique (GitHub Pages). Publier = commit sur `typo-cao`, puis :

```
git push origin typo-cao && git fetch origin main && git checkout -B push-main origin/main && git cherry-pick <commit> && git push origin push-main:main && git checkout typo-cao
```

Le site et l'atelier (HTML/JS) sont en ligne une minute après. **Le serveur**, lui, demande une mise à jour sur le VPS.

## Serveur (VPS OVH)

- `/opt/typo-cao`, conteneur Docker `typo-cao`, données dans le volume `/data` (`appareils.json`, `journal.json`, médiathèque, QR).
- Mise à jour (à donner à Nizar telle quelle) :
  `cd /opt/typo-cao && git clone --depth 1 https://github.com/Nraboudi-beep/typo-cao.git tmp && cp -r tmp/serveur/. . && rm -rf tmp && docker compose up -d --build`
- Vérification : `curl -s https://typo.atelierdedemain.fr/api/typo-cao/status` → `{"configure":true,"courrier":true,...}`
- Caddy partagé : `/opt/atelier/Caddyfile`, conteneur `atelier-caddy-1`.

## Connexion à l'atelier

- Numéro WhatsApp autorisé (`TYPO_CAO_WHATSAPP_TO`) + code à 6 chiffres, **5 minutes, usage unique, 5 essais**.
- **Jamais deux codes à la fois** : tant que le code en cours vaut encore plus d'une minute, toute nouvelle demande renvoie le même.
- Le code part depuis le **numéro de l'atelier partagé avec A2D** (+33 7 45 45 69 62, `WHATSAPP_PHONE_NUMBER_ID` dans `/opt/typo-cao/.env`), par le **modèle d'authentification `typo_cao_code`** (langue `fr`, bouton « Copier le code », créé à la main dans WhatsApp Manager : l'outil Meta de Claude ne sait pas créer ce type de modèle). Il arrive dès le premier clic, sans que la personne ait écrit avant. Format Meta : le code va dans le composant `body` **et** dans le composant `button` (`sub_type:"url"`, `index:"0"`).
- Si Meta refuse le modèle, le même code repart aussitôt en **texte libre**, qui n'arrive que si la personne a écrit au numéro dans les 24 h. L'erreur Meta est journalisée **sans le code** (`docker logs typo-cao`), et le journal de l'atelier note `code_envoye_texte`. Le bouton « Écrire « code » sur WhatsApp » (lien `wa.me` vers ce même numéro) et la relance au retour sur la page (`relance:true`, même code, en texte) restent en secours.
- L'app Meta est **partagée avec A2D** : sa réception (webhook) appartient à A2D (statuts, STOP, acceptation des devis). **Ne jamais la rediriger** ; Typo Cao n'en a pas besoin.
- **Appareils de confiance** : chaque connexion enregistre l'appareil (nom lisible, dates — ni IP ni empreinte), le jeton porte son identifiant `d`, session de **30 jours**. « Mes appareils » permet de renommer, retirer (coupé immédiatement), déconnecter tous les autres. Chacun ne voit que ses appareils. Un jeton sans `d` est refusé.

## Courrier

Service séparé (dépôt `Nraboudi-beep/courrier`). Le pont : l'atelier demande `GET /api/typo-cao/courrier-pass`, le serveur signe `{tel, exp:+2min}` avec `TYPO_CAO_COURRIER_PONT` (même valeur que `COURRIER_PONT` côté courrier), le courrier ouvre la boîte dont le champ `whatsapp` correspond.

## Tests

Première fois (PowerShell, depuis `tests`) :

```
npm install; npx playwright install chromium; cd ..\..\courrier\serveur; npm ci --omit=dev; cd ..\..\typo-cao\tests
```

Puis `node lancer.js` (ou `node lancer.js onglet.js` pour un seul fichier). Le dépôt `courrier` doit être cloné à côté (`..\..\courrier`), ou indiqué par `COURRIER_DIR` : le test de l'onglet Courrier démarre le vrai service, il lui faut ses dépendances. WhatsApp et GitHub sont simulés : aucun message réel ne part. **Toujours regarder une capture d'écran** en plus des tests : un texte crème sur fond crème passait tous les tests fonctionnels.
