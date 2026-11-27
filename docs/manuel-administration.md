# Manuel d'administration — youssefelouardi.com

Ce manuel explique comment gérer le site **sans écrire de code**, depuis un ordinateur ou un téléphone.

Adresse de l'administration : **https://youssefelouardi.com/admin/** (non indexée par les moteurs de recherche).

---

## 1. Se connecter

1. Ouvrir `/admin/`.
2. Cliquer sur **Login with GitHub** et se connecter avec le compte GitHub du propriétaire.
3. Le tableau de bord affiche les collections : Articles, Strategic Reports, E-books, Work · Outils · Réglages, Textes des pages.

> Seuls les comptes ayant accès au dépôt GitHub du site peuvent se connecter. Donner un accès « Write » à une personne lui permet de modifier le site ; le retirer coupe l'accès immédiatement.

---

## 2. Cycle de publication (toutes les collections)

Création → brouillon → aperçu privé → publication → modification → dépublication.

| Étape | Où | Effet sur le site public |
|---|---|---|
| Créer | Collection → **Nouveau** | Rien |
| Enregistrer | Bouton **Save** | Rien (brouillon dans l'onglet *Workflow*) |
| Aperçu | Panneau de droite dans l'éditeur | Rien |
| Publier | État **Publié** + **Publish now** | En ligne 2 à 3 minutes plus tard |
| Modifier | Rouvrir, modifier, **Publish** | Mise à jour 2 à 3 minutes plus tard |
| Dépublier | État **Brouillon** + **Publish** | Retiré du site, du menu et du sitemap |
| Supprimer | Bouton **Delete** | Supprimé (récupérable dans l'historique Git) |

**État « À traduire »** : le contenu reste invisible. Utile quand une version française est prête mais pas l'anglais ou l'arabe.

---

## 3. Modifier les textes des pages (Accueil, À propos, Work, Insights, Contact, Confidentialité)

*Textes des pages* → choisir la langue (Français, English, العربية) → ouvrir la section voulue :

- `home` : page d'accueil (hero, introduction, ABEXEN, réalisations, insights, collaboration)
- `about` : biographie, chronologie, méthode, vision
- `expertise_items` : les 5 domaines d'expertise
- `contact` : libellés du formulaire, listes de secteurs, besoins, budgets
- `privacy` : politique de confidentialité et mentions légales
- `seo_title` / `seo_description` de chaque page : titre et description affichés dans Google

**Mots en italique dans les titres** : entourer un mot d'astérisques, par exemple `Domaines d’*intervention*`.

Chaque langue est indépendante : modifier le français ne modifie pas l'anglais.

---

## 4. Ajouter un article

1. *Articles* → **Nouveau**.
2. **Slug** : l'adresse de la page, en minuscules et tirets (ex. `strategie-b2b-maroc`).
3. **Langue** et **État** (laisser « Brouillon » au début).
4. **Titre (H1)**, **chapeau** (150 à 160 caractères, utilisé aussi par Google), **date**, **thèmes**.
5. **Image de couverture** + **texte alternatif** (description de l'image pour l'accessibilité).
6. **Sources** : une ligne par source, avec la date.
7. **Corps** : utiliser les titres H2 et H3 (jamais H1).
8. Enregistrer, vérifier l'aperçu, passer l'état à **Publié**, puis **Publish**.

L'article apparaît dans *Insights* (filtre Articles), sur l'accueil s'il fait partie des 3 plus récents, et dans le sitemap.

---

## 5. Ajouter un e-book ou un Strategic Report (PDF)

1. *E-books* ou *Strategic Reports* → **Nouveau**.
2. Remplir titre, résumé, date, couverture (+ texte alternatif).
3. **Fichier PDF** : seuls les fichiers `.pdf` sont acceptés.
4. Rapport : contexte, méthode, période étudiée, **3 enseignements**, sources datées. Distinguer clairement les faits, les analyses personnelles et les hypothèses.
5. E-book : public cible, sommaire, version.
6. Publier.

Le site génère une **page HTML de présentation** et un **bouton de téléchargement libre**, sans demande d'email. Ne jamais publier de PDF fictif.

---

## 6. Ventures, partenariats et réalisations (Work)

*Work · Outils · Réglages* → *Work* → liste des fiches.

- **Ajouter** une fiche : bouton **Add** en bas de la liste.
- **Catégorie** : Owned Ventures, Strategic Partnerships, Selected Work & Experience.
- **Publication** : « Brouillon » = invisible, « Publié » = visible.
- **Fiche anonymisée** : cocher pour masquer le nom et le logo du client.
- **Logo** et **médias** : uniquement avec l'autorisation écrite du client.
- **Résultats vérifiables** : uniquement des résultats attestés (pas d'estimation).
- Remplir les blocs **Français / English / العربية**. Une fiche sans bloc dans une langue n'apparaît pas dans cette langue.

Fiches déjà préparées en brouillon : IBME Board, ABK Invest, German Plus, Global Home Stay, INDUSPROCESS, e-commerce électroménager, climatisation & systèmes d'eau, immobilier. Les publier seulement après accord.

---

## 7. Outils & plateformes (page À propos, section #tools)

*Work · Outils · Réglages* → *Outils & plateformes* :
- décocher **Visible** pour masquer un outil ;
- changer l'**Ordre** ;
- **Niveau d'usage** facultatif (texte libre, jamais de pourcentage ni de « certifié » sans preuve).

---

## 8. Réglages du site

*Work · Outils · Réglages* → *Réglages du site* :
- **Nom affiché dans la barre de navigation** (actuellement « ABEXEN ») ;
- email de contact, portraits (Accueil, À propos), LinkedIn ;
- **Instagram / Facebook** : laisser vide tant que l'adresse officielle n'est pas confirmée (rien ne s'affiche) ;
- **ID GA4** : laisser vide = aucune mesure d'audience. Rempli (`G-XXXXXXX`) = un bandeau de consentement s'affiche ; Google Analytics ne se charge qu'après acceptation.

**Remplacer une image** : cliquer sur l'image, **Choose different image**, téléverser la nouvelle. Mettre à jour le texte alternatif correspondant dans *Textes des pages* (`portrait_alt`).

---

## 9. Adresses (URL) et redirections

- **Changer le slug** d'une page déjà publiée : ajouter l'ancien slug dans **Anciens slugs**. Une redirection 301 est créée automatiquement.
- **Redirection manuelle** (ancienne URL quelconque) : *Réglages* → *Redirections 301*.

Les 6 articles de l'ancien site (`/blog/...`) sont déjà redirigés.

---

## 10. Demandes de contact

Les formulaires Business et Partnership envoient un email à **contact@youssefelouardi.com** avec : type, coordonnées, entreprise, secteur, besoin, budget, échéance, message, consentement prospection, source et date.
- La personne reçoit un accusé de réception dans sa langue.
- Aucune donnée n'est stockée sur le site (seul un journal technique sans données personnelles).
- Ne pas transférer une demande à ABEXEN ou à un tiers sans en informer la personne.

---

## 11. Rappels éditoriaux (cahier des charges)

- Aucun faux chiffre, témoignage, partenaire, certification, ROI garanti ou « coming soon ».
- Aucun nom ou logo client sans autorisation écrite.
- Ne jamais présenter une relation commerciale comme une participation au capital.
- Chaque image : droits d'usage + texte alternatif.

---

## 12. Mise en place technique (une seule fois, par le développeur)

1. Dépôt GitHub au nom du propriétaire ; pousser le projet sur `main`.
2. Secrets du dépôt : `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (compte FTP Hostinger). Chaque publication déclenche `.github/workflows/deploy.yml` (build + envoi FTP).
3. Admin : dans `cms-config.mjs`, remplacer `OWNER/REPO` par le dépôt et `https://OAUTH-PROXY` par un proxy OAuth GitHub gratuit (ex. Cloudflare Worker « decap-proxy », offre gratuite). Créer l'OAuth App GitHub correspondante.
4. Hostinger : créer la boîte `no-reply@youssefelouardi.com` (ou modifier `FROM_EMAIL` dans `src/static/contact.php`).
5. Travail en local sans GitHub : `npm run cms` puis `npm run serve`, ouvrir `http://localhost:4321/admin/`.

Voir aussi : `docs/sauvegarde-restauration.md`, `docs/recette.md`, `docs/points-a-confirmer.md`.
