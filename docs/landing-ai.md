# Clés gratuites pour « Générer avec l'IA »

Conditions lues dans les documentations officielles le 2 janvier 2027. Elles peuvent changer.

| | Google Gemini (choisi) | Groq |
|---|---|---|
| Modèle | `gemini-helium`, entrée et sortie gratuites | `openai/gpt-oss-120b` |
| Limite gratuite | par projet, par jour, remise à zéro à minuit heure du Pacifique. Le nombre n'est pas publié : il se lit dans AI Studio | 100 demandes par jour, 10 par minute, 200 000 jetons par jour, pour tout STORAVID |
| Photo du produit | oui | non avec ce modèle |
| Ce qu'on envoie | Google peut le réutiliser, et des personnes peuvent le lire | pas gardé par défaut |
| Usage dans STORAVID | permis, sauf pour des utilisateurs dans l'Espace économique européen, en Suisse ou au Royaume-Uni, et pas pour les moins de 18 ans | permis dans une application, selon leur contrat |
| Passage au payant | seulement si un compte de facturation est ajouté | seulement si un moyen de paiement est ajouté |

- Changer de service : une seule ligne, `SERVICE`, dans `src/lib/server/landing-writer.ts`.
- Limite par vendeur : 8 pages par 24 h (`landing-writing` dans `src/lib/server/entitlements.ts`). Un échec ne compte pas.
- France, Espagne, Allemagne, Royaume-Uni : le choix « Avec l'IA » est fermé avec Gemini, « Moi-même » reste ouvert.

## Créer les clés soi-même

1. **Gemini** : https://aistudio.google.com/apikey, « Create API key », dans un projet **sans facturation**. Ne jamais cliquer sur « Set up billing ». Une clé Gemini existe peut-être déjà pour l'analyse de produit : c'est la même. Une nouvelle clé peut mettre une minute à marcher.
2. **Pexels** : https://www.pexels.com/api/, créer un compte, demander la clé (immédiate). 200 recherches par heure, 20 000 par mois.
3. **Pixabay** : https://pixabay.com/api/docs/, se connecter : la clé s'affiche dans la page. 100 recherches par minute.

## Où les mettre

- Sur cet ordinateur : dans un fichier `.env.local` à la racine du projet, ignoré par Git : `GEMINI_API_KEY=`, `PEXELS_API_KEY=`, `PIXABAY_API_KEY=`.
- Au lancement : dans Netlify, Environment variables, avec les mêmes noms, marquées secrètes. Jamais avec `NEXT_PUBLIC_` devant.
- Ne pas les écrire dans le chat, ni dans une capture.
