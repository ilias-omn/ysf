# youssefelouardi.com — site personnel trilingue

Site statique FR / EN / AR (arabe en RTL) généré par `build.mjs`, administrable sans code via Decap CMS (`/admin/`), hébergé sur l'offre Hostinger existante. Aucun abonnement payant requis.

## Démarrer

```bash
npm install
npm run build        # production -> dist/
npm run serve        # aperçu local -> http://localhost:4321/fr/
npm run build:preprod   # préproduction : noindex partout + robots Disallow
npm run build:preview   # inclut les brouillons (toujours noindex)
```

## Où est le contenu ?

| Contenu | Fichier |
|---|---|
| Textes de toutes les pages, par langue | `src/content/i18n/fr.json`, `en.json`, `ar.json` |
| Réglages (email, réseaux, portraits, ABEXEN) | `src/content/settings.json` |
| Fiches Work (ventures, partenariats, réalisations) | `src/content/work.json` |
| Outils & plateformes (About #tools) | `src/content/tools.json` |
| Articles / Rapports / E-books | `src/content/articles/`, `reports/`, `ebooks/` (un fichier JSON par publication) |
| Redirections 301 | `src/content/redirects.json` |
| Images et PDF ajoutés depuis l'admin | `src/assets/uploads/` |

Règles appliquées automatiquement :
- Seuls les contenus `published` apparaissent ; `draft` et `to_translate` restent invisibles et hors sitemap.
- Une publication n'existe que dans sa langue. Les pages EN/AR listent les articles français avec la mention de langue, sans fausse traduction.
- Une fiche Work n'apparaît dans une langue que si cette langue est renseignée.

## Mise en ligne (une seule fois)

1. **Dépôt GitHub** au nom du propriétaire ; pousser ce dossier sur la branche `main`.
2. **Secrets FTP** Hostinger dans le dépôt : `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`. Chaque modification (code ou CMS) reconstruit et déploie le site (`.github/workflows/deploy.yml`).
3. **Admin `/admin/`** : dans `cms-config.mjs`, remplacer `OWNER/REPO` par le dépôt et `https://OAUTH-PROXY` par un proxy OAuth GitHub gratuit (par exemple un Cloudflare Worker « decap-proxy », offre gratuite). Créer l'OAuth App GitHub correspondante.
   En local, sans aucune configuration : `npm run cms` puis `npm run serve` et ouvrir `/admin/`.
4. **Formulaire** : `contact.php` envoie vers `contact@youssefelouardi.com`. Créer la boîte `no-reply@youssefelouardi.com` dans Hostinger (ou modifier `FROM_EMAIL`), puis envoyer un message test en mode Business et en mode Partnership.
5. **DNS / email** : ne rien modifier. Le site remplace uniquement le contenu de `public_html` ; garder une sauvegarde de l'ancien site avant le premier déploiement.
6. Soumettre `https://youssefelouardi.com/sitemap.xml` dans Google Search Console et Bing Webmaster Tools.

## Documents de livraison (`docs/`)

| Document | Contenu |
|---|---|
| [manuel-administration.md](docs/manuel-administration.md) | Manuel d'administration en français (propriétaire) |
| [recette.md](docs/recette.md) | Rapport de recette : tests du §12, statut et preuves |
| [sauvegarde-restauration.md](docs/sauvegarde-restauration.md) | Sauvegarde, restauration et procédure de reprise |
| [points-a-confirmer.md](docs/points-a-confirmer.md) | Tableau unique des points à confirmer, avec valeurs par défaut appliquées |
| [redirections.md](docs/redirections.md) | Correspondance ancien site → nouveau site (301) |
| `migration/ancien-site/` | Export HTML de l'ancien site (accueil + 6 articles) |
