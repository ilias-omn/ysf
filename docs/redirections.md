# Table de correspondance des URL (ancien site → nouveau site)

Relevé de l'ancien site (novembre 2026) : la page d'accueil et 6 articles sous `/blog/`. Aucun sitemap ni robots.txt n'existait. Export conservé dans `docs/migration/ancien-site/`.

| Ancienne URL | Nouvelle URL | Type |
|---|---|---|
| `/` | `/fr/` | 301 |
| `/blog` | `/fr/insights/` | 301 |
| `/blog/ingenierie-acquisition` | `/fr/insights/articles/ingenierie-acquisition/` | 301 |
| `/blog/ingenierie-roi-maroc` | `/fr/insights/articles/ingenierie-roi-maroc/` | 301 |
| `/blog/roas-vs-roi` | `/fr/insights/articles/roas-vs-roi/` | 301 |
| `/blog/optimisation-cpa` | `/fr/insights/articles/optimisation-cpa/` | 301 |
| `/blog/optimisation-cpa-maroc` (lien cassé de l'ancien site) | `/fr/insights/articles/optimisation-cpa/` | 301 |
| `/blog/neuromarketing-maroc` | `/fr/insights/articles/neuromarketing-maroc/` | 301 |
| `/blog/ecosysteme-croissance-data` | `/fr/insights/articles/ecosysteme-croissance-data/` | 301 |
| `http://` et `www.` | `https://youssefelouardi.com/...` | 301 |

Les anciens liens internes `/#contact` et `/#expertise` (ancres, non redirigeables côté serveur) ont été remplacés dans les articles par `/fr/contact/?type=business` et `/fr/about/#expertise`.

Gestion future : *Admin → Réglages → Redirections 301*, ou champ **Anciens slugs** sur chaque contenu (redirection automatique). Les règles sont générées dans `.htaccess` à chaque publication.
