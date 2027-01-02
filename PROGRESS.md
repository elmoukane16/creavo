# PROGRESS : lot-1

Règle du lot : tout reste en local sur la branche `lot-1`. Aucun push, aucun déploiement, aucun aperçu Netlify.
Mise en ligne une seule fois, quand le message est « PUBLIE LE LOT ». Avant : annoncer les crédits restants et le coût.
Exception : un bug grave en ligne. Prévenir, ne pas publier seul.

## Pour reprendre dans une nouvelle conversation
- Où : branche `lot-1`, dossier `C:\Users\elmou\Claude Code\CREAVO frontend foundation\.claude\worktrees\product-launch`. Tout est enregistré en local, rien n'est publié. En ligne : `main` à `823677f`.
- Fait : Google Sheets est terminé, et ses écrans sont validés par le propriétaire le 2027-01-02.
- Thèmes, étape 1 (Pousse, landing Routine, bouton Générer) : **validée par le propriétaire le 2027-01-02**, puis 8 corrections faites (détourage et ombre, points à côté du produit, phrases parlées, questions repliées, « Landing pages » partout, même voix après la commande, accueil ordinateur).
- Étape 2 (Pêche avec la landing Choix, Bazar avec la landing Démonstration) : construite et testée en local, **en attente de la validation du propriétaire**. Suite, après son OK seulement : étape 3 du brief. Brief : `D:\storavid-captures\storavid-lot-1\storavid-prompt-themes.md` (le relire, il change). Ne rien publier sans « PUBLIE LE LOT ».
- Clé Google : `D:\storavid-secrets\google.json`. Ne jamais l'afficher, ne jamais la mettre dans Git.
- Sheets d'essai : TEST STORAVID 1 et 2. Chaque essai crée un nouvel onglet ; le propriétaire peut les supprimer.
- Construire pour les essais : `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-anon-key next build`. Un seul essai réel à la fois (limite de Google).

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
- [x] 1. Intégrations > Google Sheets : construit et testé en local avec un faux Google (356 tests, 60 étapes dans Edge)
  - [x] Colonnes au choix du vendeur pour chaque Sheet, et source de la publicité enregistrée avec la commande
  - [x] Essai avec le vrai Google, deux vrais Sheets, deux comptes : 29 sur 29 (colonnes comprises)
  - [x] Accès retiré puis redonné, avec le vrai Google : 3 sur 3
  - [x] Fenêtre : une seule à la fois ; rouverte seulement après un départ au milieu d'une étape, moins de 30 minutes, même Sheet
  - [x] Langue des statuts par Sheet, anglais par défaut, indépendante de la langue de STORAVID
  - [x] Téléphone : deux onglets, « Dans le Sheet » et « Disponibles »
  - [x] Ad Source : « facebook / test / video1 », gardé d'une page à l'autre de la même boutique ; fbclid et ttclid reconnus ; vide sans source : 11 sur 11 avec le vrai Google
  - Essais avec le vrai Google : `tests/real/ad-source.mjs` (source, pause), `tests/real/google-sheets.mjs` (envoi), `screens.mjs` (écrans), `google-access.mjs` (accès, avec une personne)
  - Limite de Google : environ 60 lectures et 60 écritures par minute pour tout STORAVID. Au-delà, l'envoi attend et repart seul.
- [ ] Thèmes
  - [x] Étape 1 : pays, prix par boutique, pourcentage ou manuel, stock, offres ; Pousse ; landing Routine ; couleurs du produit ; avis ; garantie ; bouton Générer (IA ou moi-même)
  - Longueur de la landing à 390 px : 4,6 écrans sans avis, 4,9 avec un avis. Edge : 58 sur 58. Tests : 413, tous réussis.
  - [x] Validation du propriétaire le 2027-01-02, et 8 corrections. Edge : 59 sur 59 pour Pousse, 29 sur 29 pour Pêche et Bazar. Tests : 418, tous réussis.
  - Détourage essayé avec une photo imitant un téléphone (grain, lumière de côté, JPEG). Aucune vraie photo de téléphone sur cet ordinateur : à essayer avec une photo du propriétaire.
  - [x] Étape 2 : Pêche et Bazar (mêmes pages que Pousse, un style par thème), landing Choix (la page prend la couleur choisie), landing Démonstration (courte vidéo ou GIF, contenu du colis visible), choix du modèle dans Générer et dans l'éditeur
  - Longueur à 390 px, sans avis : Routine 4,6 écrans, Choix 4,2, Démonstration 4,5. Produits orange et blanc testés.
  - Vidéos : 10 Mo et 90 secondes au plus, dossier public `store-videos` créé par la migration 0018 (pas encore en ligne). La vidéo se charge seulement quand le client appuie.
  - Essais : `tests/edge/pousse.mjs` d'abord, puis `tests/edge/themes.mjs`, sur `tests/support/dev.mjs --built --no-owner`, avec le dossier d'images de `scripts/theme-art.mjs`.
  - [ ] Validation du propriétaire (captures de l'étape 2 dans A-ENVOYER)
  - [ ] Étape 2 : Pêche + Choix, Bazar + Démonstration
  - [ ] Étape 3 : trois boutiques (Côte d'Ivoire, Cameroun, Maroc), avec Google Sheet
  - Essais : `tests/offers.test.ts`, `themes.test.ts`, `palette.test.ts`, `landing-writer.test.ts`, et le parcours dans Edge : `node tests/support/dev.mjs --built` puis `node tests/edge/pousse.mjs <dossier>` (images d'essai : `node scripts/theme-art.mjs <dossier>`)
  - IA : essayée seulement avec des réponses simulées. Clés et limites : `docs/landing-ai.md`
  - Pas fait : langue arabe et darija ; vidéo ou GIF (avec Démonstration) ; photo jointe par le client à son avis ; couleur automatique sur les pages produit de la boutique ; fiche d'essai sur un vrai iPhone
- [ ] E-mails (demande à venir)
- [ ] Texte de partage du site : il parle encore d'IA et de vidéos, outils cachés (proposé, à confirmer)

## Essais
| Essai | Google | Résultat |
|---|---|---|
| 20 commandes en même temps | vrai | réussi |
| Changement de statut après tri | vrai | réussi |
| Ligne supprimée | vrai | réussi |
| Colonne ajoutée | vrai | réussi |
| Titre renommé | vrai | réussi |
| Accès retiré puis redonné | vrai | réussi (fait avant la correction d'Ad Source) |
| Téléphone avec + et zéros | vrai | réussi |
| Deux comptes | vrai | réussi |
| Ad Source : UTM, changement de page, sans UTM, fbclid, ttclid | vrai | réussi |
| Pause et reprise | vrai | réussi |
| Google en panne | simulation | réussi (impossible à provoquer chez Google) |

Pas essayé : un vrai iPhone ; Ad Source dans le panier d'une boutique (`/s/...`) avec le vrai Google, vérifié seulement par les tests automatiques.

## Décisions
- Envoi à sens unique, de STORAVID vers le Sheet. La ligne est retrouvée par le numéro de commande, la colonne par son titre.
- Langue des statuts : par Sheet, anglais par défaut.
- Ad Source = source / campagne / contenu, seulement ce qui est connu. Les colonnes UTM séparées restent disponibles.
- La première source connue gagne, pendant 30 jours, jusqu'à la commande. Elle reste dans le navigateur de l'acheteur.
- La source est partagée entre les pages d'une même boutique, jamais entre deux vendeurs.
- Sans SKU, la colonne Product SKU montre l'identifiant du produit.

### Thèmes et landing (étape 1)
- Une boutique sans thème garde son design et ses totaux. Une page de vente déjà publiée garde son adresse, son texte, son prix et son design.
- Un seul calcul, dans la base (`shop_quote`), pour afficher et pour facturer. L'écran du vendeur a le même calcul, comparé par un test.
- Prix de base par boutique, aucune conversion. Un pourcentage compte sur toutes les pièces ; un prix manuel enlève le même montant avec une variante plus chère.
- Pas de 100 % sur une commande entière. Passer d'un prix manuel à un pourcentage prend le pas de 5 % le plus proche, jamais plus généreux à égalité.
- Une landing demande une boutique publiée qui vend le produit : elle utilise ses prix, ses offres et sa livraison.
- Masquer un avis ne change pas la note. « Commande livrée » seulement pour un avis venu du lien.
- Le favori remplace « Compte » dans la barre de Pousse, car les acheteurs n'ont pas de compte ; l'aide prend la dernière place.
- IA : Gemini par défaut, 8 pages par vendeur et par jour, un échec ne compte pas. Un chiffre, une matière ou une promesse absents de la fiche du produit sont retirés.

## À faire au lancement du lot
0. Ordre des fichiers de base : `0017_google_sheets.sql`, puis `0018_themes_offers.sql`, avant de publier le site. Rien à changer pour les boutiques existantes.
   Dans Netlify, pour l'IA et les photos (facultatif) : `GEMINI_API_KEY`, `PEXELS_API_KEY`, `PIXABAY_API_KEY`. Sans elles, « Moi-même » marche.
1. Base en ligne : lancer `supabase/migrations/0017_google_sheets.sql` (après sauvegarde, avec l'accord du propriétaire). Vérifier que `pg_cron` est actif : il relance les envois toutes les 5 minutes.
   Ce fichier ajoute : les 4 colonnes de source dans `orders`, les tables de Google Sheets, la file d'envoi, et la boutique dans `public_page`. Le lancer avant de publier le site.
2. Netlify : ajouter `GOOGLE_SERVICE_ACCOUNT_JSON` (tout le contenu de `google.json`, saisi par le propriétaire, marqué secret).
3. Annoncer crédits restants et coût, puis publier une seule fois.

## Journal
- 2027-01-01 : étape 1, base de données, connexion à Google et envoi à sens unique.
- 2027-01-01 : étape 2, page, raccourci dans chaque boutique, français et anglais, test à deux comptes.
- 2027-01-01 : vrai test Google ; lignes protégées pendant un tri, colonnes trouvées par leur titre, fenêtre rouverte après un retour sur iPhone, textes corrigés.
- 2027-01-02 : écran « Colonnes », formats (pays ISO, téléphone international, montant à encaisser, SKU), source de la publicité.
- 2027-01-02 : fenêtre qui se rouvrait seule corrigée, langue des statuts par Sheet, onglets sur téléphone, lignes des commandes plus jamais en gras, tous les essais refaits avec le vrai Google.
- 2027-01-02 : Ad Source. Cause : chaque page de vente gardait la source pour elle seule, et un acheteur parti avant le chargement des scripts la perdait. Corrigé, essayé avec le vrai Google.
- 2027-01-02 : thèmes, étape 1. Trouvé et corrigé pendant les essais : images du thème et lien d'avis bloqués par la page de connexion, compteurs d'offres et de visites jamais envoyés, total sans l'ajout après un rechargement, échec de l'IA compté comme une page.
