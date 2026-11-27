# Sauvegarde, restauration et reprise

## Ce qui constitue le site

| Élément | Où | Sauvegardé par |
|---|---|---|
| Code, textes, articles, fiches Work, réglages | Dépôt GitHub (propriétaire) | Historique Git complet, chaque modification est versionnée |
| Images et PDF ajoutés depuis l'admin | `src/assets/uploads/` dans le dépôt | Historique Git |
| Site publié | Hostinger `public_html/` | Reconstructible à tout moment depuis le dépôt |
| Emails | Boîte Hostinger existante | Non concernée par le site (ne pas modifier MX/SPF/DKIM/DMARC) |

Aucune base de données : **le dépôt Git est la sauvegarde complète**.

## Sauvegarde initiale (avant la première mise en ligne)

1. hPanel Hostinger → *Fichiers* → *Sauvegardes* : télécharger une sauvegarde complète de l'ancien site.
2. Conserver aussi `docs/migration/ancien-site/` (export HTML des pages et des 6 articles).
3. Noter les enregistrements DNS actuels (MX, SPF, DKIM, DMARC) avant toute intervention.

## Sauvegarde courante

- Automatique : chaque publication crée un commit dans GitHub.
- Copie hors GitHub (mensuelle conseillée) : sur GitHub, *Code* → *Download ZIP*, et conserver le fichier.

## Restaurer une version précédente d'un contenu

1. GitHub → fichier concerné (ex. `src/content/articles/roas-vs-roi.json`) → *History*.
2. Ouvrir la version voulue → copier le contenu → l'éditer dans le fichier actuel → *Commit*.
3. Le site se reconstruit et se redéploie automatiquement (2 à 3 minutes).

## Restaurer tout le site (reprise complète)

Sur n'importe quel ordinateur avec Node.js 20 ou plus :

```bash
git clone https://github.com/OWNER/REPO.git
cd REPO
npm ci
npm run build
```

Envoyer le contenu de `dist/` (y compris le fichier caché `.htaccess`) dans `public_html/` par FTP ou via le gestionnaire de fichiers Hostinger.

**Retour à l'ancien site** (si besoin immédiat) : restaurer la sauvegarde Hostinger téléchargée à l'étape « Sauvegarde initiale ».

## Changer de développeur

Tous les accès restent au propriétaire : compte GitHub, hébergement, domaine et email. Pour un nouveau développeur, lui donner un accès au dépôt GitHub, puis le retirer à la fin de sa mission. Aucun compte critique ne doit être au nom d'un développeur.
