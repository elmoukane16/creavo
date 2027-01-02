# PROGRESS : lot-1

Règle du lot : tout reste en local sur la branche `lot-1`. Aucun push, aucun déploiement, aucun aperçu Netlify.
Mise en ligne une seule fois, quand le message est « PUBLIE LE LOT ». Avant : annoncer les crédits restants et le coût.
Exception : un bug grave en ligne. Prévenir, ne pas publier seul.

## Tâches
- [x] 1. Intégrations > Google Sheets : construit et testé en local avec un faux Google (323 tests, 26 étapes dans Edge)
  - [x] Colonnes au choix du vendeur pour chaque Sheet, et source de la publicité enregistrée avec la commande
  - [x] Essai avec le vrai Google, deux vrais Sheets, deux comptes : 24 sur 24 (colonnes comprises)
  - [ ] Accès retiré puis redonné : test lancé, attend le propriétaire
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
- 2027-01-01 : étape 2, page, raccourci dans chaque boutique, français et anglais, test à deux comptes. Captures : `D:\storavid\google-sheets`.
- 2027-01-01 : vrai test Google ; lignes protégées pendant un tri, colonnes trouvées par leur titre, fenêtre rouverte après un retour sur iPhone, textes corrigés.
- 2027-01-02 : écran « Colonnes », formats (pays ISO, téléphone international, montant à encaisser, SKU), source de la publicité.
