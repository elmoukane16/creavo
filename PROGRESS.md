# PROGRESS : lot-1

Règle du lot : tout reste en local sur la branche `lot-1`. Aucun push, aucun déploiement, aucun aperçu Netlify.
Mise en ligne une seule fois, quand le message est « PUBLIE LE LOT ». Avant : annoncer les crédits restants et le coût.
Exception : un bug grave en ligne. Prévenir, ne pas publier seul.

## Règle permanente : captures d'écran
- Un seul dossier à regarder : `D:\storavid-captures\A-ENVOYER`, hors du projet Git.
- Avant chaque série, vider ce dossier, puis y mettre seulement les nouvelles captures.
- 6 images au plus : des planches ordinateur et téléphone, un titre clair sur chaque écran, numérotées `1-...`, `2-...`, `3-...`.
- Montrer seulement ce qui est nouveau ou modifié.
- Ajouter `LISEZ-MOI.txt` : date, ce qui a changé, ce que le propriétaire doit vérifier.
- À la fin, ouvrir le dossier à l'écran et écrire la liste exacte des fichiers à envoyer.
- Supprimer seulement les captures créées par Claude. Ne jamais toucher aux images du site, aux photos de produits, à `D:\storavid-lot-1`, `D:\storavid-sauvegarde` ni `D:\storavid-secrets`.
- Aucune capture ne montre une clé ou de vrais clients.

## Tâches
- [x] 1. Intégrations > Google Sheets : construit et testé en local avec un faux Google (323 tests, 26 étapes dans Edge)
  - [x] Colonnes au choix du vendeur pour chaque Sheet, et source de la publicité enregistrée avec la commande
  - [x] Essai avec le vrai Google, deux vrais Sheets, deux comptes : 24 sur 24 (colonnes comprises)
  - [x] Accès retiré puis redonné, avec le vrai Google
  - [x] Fenêtre : une seule à la fois ; rouverte seulement après un départ au milieu d'une étape, moins de 30 minutes, même Sheet
  - [x] Langue des statuts par Sheet, anglais par défaut, indépendante de la langue de STORAVID
  - [x] Téléphone : deux onglets, « Dans le Sheet » et « Disponibles »
  - Essais avec le vrai Google : `tests/real/google-sheets.mjs` (envoi), `screens.mjs` (écrans), `google-access.mjs` (accès, avec une personne)
  - Limite de Google : environ 60 lectures et 60 écritures par minute pour tout STORAVID. Au-delà, l'envoi attend et repart seul.
- [ ] Thèmes (demande à venir)
- [ ] E-mails (demande à venir)
- [ ] Texte de partage du site : il parle encore d'IA et de vidéos, outils cachés (proposé, à confirmer)

## À faire au lancement du lot
1. Base en ligne : lancer `supabase/migrations/0017_google_sheets.sql` (après sauvegarde, avec l'accord du propriétaire). Vérifier que `pg_cron` est actif : il relance les envois toutes les 5 minutes.
2. Netlify : ajouter `GOOGLE_SERVICE_ACCOUNT_JSON` (la clé, saisie par le propriétaire).
3. Annoncer crédits restants et coût, puis publier une seule fois.

## Journal
- 2027-01-01 : étape 1, base de données, connexion à Google et envoi à sens unique.
- 2027-01-01 : étape 2, page, raccourci dans chaque boutique, français et anglais, test à deux comptes.
- 2027-01-01 : vrai test Google ; lignes protégées pendant un tri, colonnes trouvées par leur titre, fenêtre rouverte après un retour sur iPhone, textes corrigés.
- 2027-01-02 : écran « Colonnes », formats (pays ISO, téléphone international, montant à encaisser, SKU), source de la publicité.
- 2027-01-02 : fenêtre qui se rouvrait seule corrigée, langue des statuts par Sheet, onglets sur téléphone, lignes des commandes plus jamais en gras, tous les essais refaits avec le vrai Google.
