# Rapport de recette — youssefelouardi.com

Version : novembre 2026 · Environnement testé : préproduction locale (`npm run build` + `npm run serve`).

Légende : ✅ vérifié · ⏳ à vérifier après mise en ligne (nécessite les accès Hostinger / GitHub) · ⚠️ point ouvert

## 1. Tests du cahier des charges (§12)

| Test | Critère d'acceptation | Statut | Preuve / remarque |
|---|---|---|---|
| Navigation | 5 pages, desktop et mobile, CTA et ancres corrects | ✅ | 18 pages principales (5 + confidentialité × 3 langues) en 200 ; ancres `#ventures`, `#partnerships`, `#selected-work`, `#expertise`, `#tools` présentes ; CTA hero → `/fr/contact/?type=business` et `/fr/about/` ; collaboration → `?type=partnership`. Captures desktop 1440 px et mobile 390 px contrôlées. |
| FR / EN / AR | 5 pages renseignées, arabe RTL, sélecteur sans pages fictives | ✅ | `<html lang="ar" dir="rtl">` ; emails, URL et noms de marques en LTR ; un article uniquement français renvoie le sélecteur EN/AR vers la liste Insights de la langue, sans fausse traduction ni hreflang. |
| Admin : article | Création, modification, aperçu, publication, dépublication sans code | ⏳ | Collections et workflow éditorial configurés et générés (`/admin/config.yml` valide). Publication et dépublication vérifiées au niveau du build (un contenu `draft` n'est ni publié ni dans le sitemap). Démonstration en ligne après connexion GitHub OAuth. |
| Admin : PDF | Upload e-book + couverture ; landing HTML ; téléchargement correct | ✅ / ⏳ | Test avec contenu temporaire : page HTML générée, bouton de téléchargement (`file_download`), CTA business discret, couverture affichée dans la liste, champ PDF limité aux fichiers `.pdf`. Upload réel via l'admin à démontrer en ligne. |
| Admin : médias / outils | Image remplacée, alt modifié, outil activé/désactivé sans code | ✅ / ⏳ | Champs portrait, alt (Textes des pages), Visible/Ordre des outils présents ; rendu vérifié au build. Démonstration en ligne. |
| Admin : Work | Fiche créée en brouillon invisible puis publiée, statut correct | ✅ | 8 fiches en brouillon non générées ; fiches publiées générées avec rôle, période, statut. Résultats vérifiables, logo et médias affichés seulement s'ils sont renseignés (testé). |
| Formulaires | 2 modes, notification réelle, erreur/succès, anti-spam, données non divulguées | ✅ / ⏳ | Sélection automatique `?type=` ; validation client et serveur ; honeypot + délai minimal + limitation (5/h/IP) ; POST uniquement, aucune donnée dans l'URL ni dans l'analytics ; accusé de réception FR/EN/AR ; source du lead transmise. **Envoi d'email réel à tester sur Hostinger** (PHP indisponible en local, réponse simulée). |
| SEO / GEO | Meta, JSON-LD, hreflang, sitemap, robots, 301, GSC readiness | ✅ | H1 unique sur toutes les pages ; canonical ; hreflang fr/en/ar + x-default réciproques ; sitemap de 30 URL avec alternates ; JSON-LD Person, Organization, WebSite, BlogPosting, BreadcrumbList ; robots.txt autorise OAI-SearchBot et bloque `/admin/` ; 9 redirections 301 testées. |
| Email / DNS | Boîte professionnelle opérationnelle après mise en ligne | ⏳ | Aucune modification DNS prévue. Tester envoi et réception avant et après la bascule. |
| Performance | Responsive, absence d'erreur majeure, audit Lighthouse communiqué | ✅ / ⚠️ | Responsive vérifié de 390 à 1440 px, sans défilement horizontal ; animations désactivées avec `prefers-reduced-motion`. **Audit Lighthouse à exécuter** (commande ci-dessous) ; non lancé dans l'environnement de développement. |
| Propriété | Source, accès, backups, guide français, procédure de reprise | ✅ / ⏳ | Guide : `docs/manuel-administration.md` ; reprise : `docs/sauvegarde-restauration.md`. Création du dépôt et des accès au nom du propriétaire à faire. |

## 2. Contrôles complémentaires effectués

- **Liens internes** : 858 liens et ressources vérifiés sur 32 pages ; 0 lien cassé, 0 ancre manquante, 0 image sans texte alternatif.
- **Contenus interdits** : aucun compteur, témoignage, pourcentage de maîtrise, certification, partenaire non validé ni « coming soon ». Instagram et Facebook masqués.
- **Migration** : 6 articles repris intégralement ; anciennes ancres `/#contact` et `/#expertise` remplacées.
- **Confidentialité** : responsable du traitement et orientation éventuelle vers ABEXEN expliqués avant l'envoi ; case de prospection séparée et non cochée ; mentions légales ; Google Analytics chargé uniquement après consentement, et seulement si un ID est renseigné.

## 3. Audit Lighthouse (à lancer)

Site en ligne ou préproduction :

```bash
npx lighthouse https://youssefelouardi.com/fr/ --output=html --output-path=docs/lighthouse/home-fr.html
npx lighthouse https://youssefelouardi.com/en/ --output=html --output-path=docs/lighthouse/home-en.html
npx lighthouse https://youssefelouardi.com/ar/ --output=html --output-path=docs/lighthouse/home-ar.html
```

Ou dans Chrome / Edge : clic droit → *Inspecter* → onglet *Lighthouse* → *Analyser*.

## 4. Reste à faire avant la validation finale

1. Créer le dépôt GitHub et les secrets FTP ; premier déploiement en préproduction (`npm run build:preprod`, noindex).
2. Configurer l'OAuth de l'admin et faire la démonstration en direct au propriétaire (le propriétaire valide sur démonstration, pas sur captures).
3. Tester le formulaire réel (Business et Partnership), l'accusé de réception et la boîte email.
4. Lancer et joindre l'audit Lighthouse.
5. Soumettre le sitemap dans Google Search Console et Bing Webmaster Tools.
6. Obtenir l'autorisation de bascule en production.
