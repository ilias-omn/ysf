// Generates the Decap CMS configuration (served at /admin/config.yml).
// Text collections are derived from the i18n JSON files, so every text on the site
// is editable without anyone maintaining a parallel list of fields.

const humanize = (k) => k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

function fieldFor(name, value) {
  const label = humanize(name);
  if (typeof value === 'string') return { name, label, widget: value.length > 90 ? 'text' : 'string', required: false };
  if (typeof value === 'number') return { name, label, widget: 'number', required: false };
  if (typeof value === 'boolean') return { name, label, widget: 'boolean', required: false };
  if (Array.isArray(value)) {
    if (value.length && typeof value[0] === 'object') return { name, label, widget: 'list', collapsed: true, fields: fieldsFrom(value[0]) };
    return { name, label, widget: 'list', field: { name: 'item', label: 'Élément', widget: 'string' } };
  }
  return { name, label, widget: 'object', collapsed: true, fields: fieldsFrom(value) };
}
const fieldsFrom = (obj) => Object.entries(obj).map(([k, v]) => fieldFor(k, v));

const STATUS = { name: 'status', label: 'État', widget: 'select', default: 'draft', options: [
  { label: 'Brouillon (invisible)', value: 'draft' },
  { label: 'À traduire (invisible)', value: 'to_translate' },
  { label: 'Publié', value: 'published' },
] };
const LANG = { name: 'lang', label: 'Langue', widget: 'select', default: 'fr', options: [
  { label: 'Français', value: 'fr' }, { label: 'English', value: 'en' }, { label: 'العربية', value: 'ar' },
] };
const SLUG = { name: 'slug', label: 'Slug (URL)', widget: 'string', hint: 'Minuscules et tirets. Si vous le modifiez après publication, ajoutez l’ancien dans « Anciens slugs ».', pattern: ['^[a-z0-9-]+$', 'Minuscules, chiffres et tirets uniquement'] };
const OLD_SLUGS = { name: 'old_slugs', label: 'Anciens slugs (redirection 301 automatique)', widget: 'list', required: false, field: { name: 'item', label: 'Ancien slug', widget: 'string' }, hint: 'Si vous changez le slug d’une page déjà publiée, ajoutez ici l’ancien : une redirection 301 est créée automatiquement.' };
const SEO_TITLE = { name: 'seo_title', label: 'Titre SEO (facultatif, sinon le titre est utilisé)', widget: 'string', required: false };
const PDF = { name: 'pdf', label: 'Fichier PDF', widget: 'file', required: false, pattern: ['\\.pdf$', 'Fichier PDF uniquement (.pdf)'], media_library: { config: { multiple: false } } };
const COVER = [
  { name: 'cover', label: 'Image de couverture', widget: 'image', required: false },
  { name: 'cover_alt', label: 'Texte alternatif de la couverture (obligatoire si image)', widget: 'string', required: false },
];
const DATE = { name: 'date', label: 'Date de publication', widget: 'datetime', format: 'YYYY-MM-DD', date_format: 'DD/MM/YYYY', time_format: false };
const strList = (name, label, item, widget = 'string') => ({ name, label, widget: 'list', required: false, field: { name: 'item', label: item, widget } });

const workLocale = (code, label) => ({ name: code, label, widget: 'object', collapsed: true, required: false, fields: [
  { name: 'title', label: 'Titre (si différent du nom / fiche anonymisée)', widget: 'string', required: false },
  { name: 'kicker', label: 'Surtitre (ex. Selected Work · Education)', widget: 'string', required: false },
  { name: 'role', label: 'Rôle exact', widget: 'string', required: false },
  { name: 'period', label: 'Période', widget: 'string', required: false },
  { name: 'status', label: 'Statut affiché', widget: 'string', required: false },
  { name: 'sector', label: 'Secteur', widget: 'string', required: false },
  { name: 'summary', label: 'Résumé', widget: 'text', required: false },
  { name: 'description', label: 'Description (fiche détaillée)', widget: 'text', required: false },
  { name: 'objective', label: 'Objectif', widget: 'text', required: false },
  strList('interventions', 'Contributions', 'Contribution'),
  strList('deliverables', 'Livrables', 'Livrable'),
  strList('results', 'Résultats vérifiables (uniquement attestés)', 'Résultat'),
] });

export function buildCmsConfig({ T, settings = {} }) {
  // admin_mode "demo": no login, content pre-loaded, edits stay in the visitor's browser (nothing reaches the site).
  // admin_mode "github": real saving to the GitHub repository (access token sign-in).
  const demo = settings.admin_mode === 'demo';
  return {
    backend: demo ? { name: 'test-repo' } : {
      name: 'github',
      repo: 'ilias-omn/ysf',          // dépôt GitHub (à transférer au compte du propriétaire avant la livraison)
      branch: 'main',
      // Connexion : « Se connecter avec un jeton d'accès » (jeton GitHub, voir docs/manuel-administration.md §1).
      // En local : « Travailler avec un dépôt local » (Chrome/Edge), sans serveur.
    },
    // Brouillons : champ « État » (Brouillon / À traduire / Publié) sur chaque contenu.
    locale: 'fr',
    site_url: 'https://youssefelouardi.com',
    display_url: 'https://youssefelouardi.com',
    media_folder: 'src/assets/uploads',
    public_folder: '/assets/uploads',
    collections: [
      {
        name: 'articles', label: 'Articles', label_singular: 'Article', folder: 'src/content/articles', extension: 'json', format: 'json',
        create: true, delete: true, slug: '{{fields.slug}}', summary: '{{title}} — {{lang}} — {{status}}', sortable_fields: ['date', 'title'],
        fields: [
          SLUG, LANG, STATUS,
          { name: 'title', label: 'Titre (H1)', widget: 'string' },
          SEO_TITLE, OLD_SLUGS,
          { name: 'description', label: 'Chapeau / meta description', widget: 'text', hint: '150–160 caractères conseillés' },
          DATE,
          { name: 'author', label: 'Auteur', widget: 'string', default: 'Youssef El Ouardi' },
          { name: 'series', label: 'Série (ex. « SÉRIE … · ARTICLE 1 / 6 »)', widget: 'string', required: false },
          strList('tags', 'Thèmes', 'Thème'),
          ...COVER,
          strList('sources', 'Sources (datées)', 'Source'),
          { name: 'body', label: 'Corps de l’article', widget: 'markdown', hint: 'Utiliser les titres H2/H3 (pas de H1). Chaque image doit avoir un texte alternatif.' },
        ],
      },
      {
        name: 'reports', label: 'Strategic Reports', label_singular: 'Rapport', folder: 'src/content/reports', extension: 'json', format: 'json',
        create: true, delete: true, slug: '{{fields.slug}}', summary: '{{title}} — {{lang}} — {{status}}',
        fields: [
          SLUG, LANG, STATUS,
          { name: 'title', label: 'Titre', widget: 'string' },
          SEO_TITLE, OLD_SLUGS,
          { name: 'summary', label: 'Résumé', widget: 'text' },
          DATE,
          { name: 'edition', label: 'Édition', widget: 'string', required: false },
          { name: 'context', label: 'Contexte', widget: 'text', required: false },
          { name: 'method', label: 'Méthode', widget: 'text', required: false, hint: 'Distinguer faits, analyses personnelles et hypothèses.' },
          { name: 'period', label: 'Période étudiée', widget: 'string', required: false },
          strList('takeaways', '3 enseignements', 'Enseignement', 'text'),
          strList('sources', 'Sources datées', 'Source'),
          ...COVER,
          PDF,
          { name: 'body', label: 'Contenu HTML détaillé (landing)', widget: 'markdown', required: false },
        ],
      },
      {
        name: 'ebooks', label: 'E-books', label_singular: 'E-book', folder: 'src/content/ebooks', extension: 'json', format: 'json',
        create: true, delete: true, slug: '{{fields.slug}}', summary: '{{title}} — {{lang}} — {{status}}',
        fields: [
          SLUG, LANG, STATUS,
          { name: 'title', label: 'Titre', widget: 'string' },
          SEO_TITLE, OLD_SLUGS,
          { name: 'abstract', label: 'Résumé', widget: 'text' },
          DATE,
          { name: 'version', label: 'Version', widget: 'string', required: false },
          { name: 'audience', label: 'Public cible', widget: 'text', required: false },
          strList('toc', 'Sommaire', 'Chapitre'),
          ...COVER,
          PDF,
          { name: 'body', label: 'Présentation détaillée', widget: 'markdown', required: false },
        ],
      },
      {
        name: 'data', label: 'Work · Outils · Réglages', files: [
          { name: 'work', label: 'Work (ventures, partenariats, réalisations)', file: 'src/content/work.json', format: 'json', fields: [
            { name: 'items', label: 'Fiches', widget: 'list', summary: '{{fields.name}}{{fields.slug}} — {{fields.category}} — {{fields.publish_state}}', fields: [
              SLUG,
              { name: 'name', label: 'Nom (vide si anonymisé)', widget: 'string', required: false },
              { name: 'category', label: 'Catégorie', widget: 'select', options: [
                { label: 'Founded Ventures', value: 'ventures' }, { label: 'Strategic Partnerships', value: 'partnerships' }, { label: 'Selected Work & Experience', value: 'selected' }, { label: 'Future Ventures (jamais publié)', value: 'future' }] },
              { name: 'publish_state', label: 'Publication', widget: 'select', default: 'draft', options: [
                { label: 'Brouillon (invisible)', value: 'draft' }, { label: 'Publié', value: 'published' }] },
              { name: 'anonymized', label: 'Fiche anonymisée', widget: 'boolean', default: false },
              { name: 'permission', label: 'Autorisation / note interne (non affichée)', widget: 'string', required: false },
              { name: 'external_url', label: 'URL externe', widget: 'string', required: false },
              { name: 'logo', label: 'Logo (uniquement avec droits explicites)', widget: 'image', required: false },
              { name: 'media', label: 'Médias (images avec droits d’usage)', widget: 'list', required: false, fields: [
                { name: 'image', label: 'Image', widget: 'image' },
                { name: 'alt', label: 'Texte alternatif (obligatoire)', widget: 'string' },
                { name: 'caption', label: 'Légende', widget: 'string', required: false }] },
              OLD_SLUGS,
              { name: 'sort', label: 'Ordre', widget: 'number', default: 1, value_type: 'int' },
              workLocale('fr', 'Français'), workLocale('en', 'English'), workLocale('ar', 'العربية'),
            ] },
          ] },
          { name: 'tools', label: 'Outils & plateformes (About)', file: 'src/content/tools.json', format: 'json', fields: [
            { name: 'groups', label: 'Groupes', widget: 'list', summary: '{{fields.label.fr}}', fields: [
              { name: 'key', label: 'Clé', widget: 'string' },
              { name: 'sort', label: 'Ordre', widget: 'number', value_type: 'int' },
              { name: 'label', label: 'Libellé', widget: 'object', fields: [
                { name: 'fr', label: 'FR', widget: 'string' }, { name: 'en', label: 'EN', widget: 'string' }, { name: 'ar', label: 'AR', widget: 'string' }] },
              { name: 'items', label: 'Outils', widget: 'list', summary: '{{fields.name}}', fields: [
                { name: 'name', label: 'Nom', widget: 'string' },
                { name: 'visible', label: 'Visible', widget: 'boolean', default: true },
                { name: 'sort', label: 'Ordre', widget: 'number', value_type: 'int' },
                { name: 'usage', label: 'Niveau d’usage (facultatif, sans pourcentage)', widget: 'string', required: false },
              ] },
            ] },
          ] },
          { name: 'settings', label: 'Réglages du site', file: 'src/content/settings.json', format: 'json', fields: [
            { name: 'site_url', label: 'URL du site', widget: 'string' },
            { name: 'admin_mode', label: 'Mode de l’administration', widget: 'select', options: [{ label: 'Démo (sans connexion, rien n’est enregistré sur le site)', value: 'demo' }, { label: 'GitHub (enregistrement réel, jeton d’accès)', value: 'github' }], hint: 'Réglage développeur.' },
            { name: 'credit', label: 'Crédit du site (pied de page)', widget: 'object', required: false, fields: [{ name: 'name', label: 'Nom', widget: 'string', required: false, hint: 'Vide = aucun crédit affiché.' }, { name: 'url', label: 'Lien (portfolio)', widget: 'string', required: false }] },
            { name: 'header_label', label: 'Nom affiché dans la barre de navigation', widget: 'string', required: false, hint: 'Vide = aucun nom affiché. Le cahier des charges prévoit le wordmark YOUSSEF EL OUARDI.' },
            { name: 'wordmark', label: 'Wordmark', widget: 'string' },
            { name: 'signature', label: 'Signature', widget: 'string' },
            { name: 'slogan', label: 'Slogan', widget: 'string' },
            { name: 'contact_email', label: 'Email de contact', widget: 'string' },
            { name: 'portrait_home', label: 'Portrait — Accueil', widget: 'image' },
            { name: 'portrait_about', label: 'Portrait — À propos', widget: 'image' },
            { name: 'socials', label: 'Réseaux', widget: 'object', fields: [
              { name: 'linkedin', label: 'LinkedIn', widget: 'string', required: false },
              { name: 'instagram', label: 'Instagram (vide = masqué)', widget: 'string', required: false },
              { name: 'facebook', label: 'Facebook (vide = masqué)', widget: 'string', required: false }] },
            { name: 'abexen_url', label: 'URL ABEXEN', widget: 'string' },
            { name: 'analytics', label: 'Mesure d’audience', widget: 'object', fields: [
              { name: 'ga4_id', label: 'ID GA4 (G-XXXXXXX). Laisser vide : aucune mesure. Rempli : bandeau de consentement affiché.', widget: 'string', required: false },
              { name: 'note', label: 'Note', widget: 'text', required: false }] },
          ] },
          { name: 'redirects', label: 'Redirections 301', file: 'src/content/redirects.json', format: 'json', fields: [
            { name: 'rules', label: 'Règles', widget: 'list', summary: '{{fields.from}} → {{fields.to}}', fields: [
              { name: 'from', label: 'Ancienne URL (ex. /blog/mon-article)', widget: 'string' },
              { name: 'to', label: 'Nouvelle URL', widget: 'string' }] },
          ] },
        ],
      },
      {
        name: 'texts', label: 'Textes des pages', files: ['fr', 'en', 'ar'].map((code) => ({
          name: code, label: { fr: 'Textes — Français', en: 'Textes — English', ar: 'Textes — العربية' }[code],
          file: `src/content/i18n/${code}.json`, format: 'json',
          fields: fieldsFrom(T[code]),
        })),
      },
    ],
  };
}
