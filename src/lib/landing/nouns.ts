/** Small French grammar for product names, so a sentence sounds like a person: "ce petit gel", "cette petite crème", "elle part". */
type Gender = "m" | "f";
const M = "gel sérum savon shampoing shampooing baume masque parfum lait déodorant rouge mascara fard gloss crayon vernis pinceau peigne sèche-cheveux lisseur rasoir épilateur mixeur blender robot hachoir couteau presse-agrumes appareil chargeur câble support casque haut-parleur microphone micro téléphone écran clavier projecteur ventilateur humidificateur diffuseur aspirateur balai organisateur organiseur rangement panier tapis coussin drap rideau miroir cadre vase porte-clés sac portefeuille bracelet collier pantalon jean short pull t-shirt tee-shirt polo chemisier manteau blouson costume pyjama boubou pagne foulard chapeau bonnet maillot soutien-gorge correcteur jouet puzzle doudou biberon siège porte-bébé stylo cahier outil tournevis kit set lot coffret flacon pot tube spray nettoyant détachant filtre thermos gobelet verre bol plat moule tabouret fauteuil canapé lit matelas bureau gilet short vélo".split(" ");
const F = "crème huile lotion brosse pince trousse serviette éponge bougie lampe ampoule veilleuse torche batterie enceinte montre caméra tablette souris coque prise multiprise clé radio machine bouilloire cafetière poêle casserole marmite râpe gourde bouteille tasse assiette boîte valise malle housse couverture couette nappe chaise table étagère armoire robe jupe chemise veste ceinture casquette cravate chaussure basket sandale bague chaîne poupée poussette voiture trottinette balance éplucheuse tondeuse perceuse colle peinture poudre palette lime gaine combinaison".split(" ");
const MP = "écouteurs gants ciseaux rideaux draps collants leggings bijoux jouets couteaux".split(" ");
const FP = "lunettes chaussures baskets sandales chaussettes boucles bougies serviettes".split(" ");
/** Nobody says "ce petit canapé" of a sofa. */
const LARGE = new Set("canapé lit matelas bureau armoire fauteuil table machine vélo valise malle boubou manteau costume".split(" "));
const vowel = (w: string) => /^[aeiouyhàâäéèêëîïôöûü]/i.test(w);

export interface Noun { word: string; gender: Gender; plural: boolean }
/** The first word of the name, when it is one we are sure of. */
export function nounOf(name: string): Noun | null {
  const word = name.trim().toLowerCase().split(/[\s,(]+/)[0]?.normalize("NFC") ?? "";
  if (MP.includes(word)) return { word, gender: "m", plural: true };
  if (FP.includes(word)) return { word, gender: "f", plural: true };
  if (M.includes(word)) return { word, gender: "m", plural: false };
  if (F.includes(word)) return { word, gender: "f", plural: false };
  return null;
}
/** "ce petit gel", "cette petite crème", "cet appareil" ... and "ce produit" when the name is not a word we know. */
export function thisOne(name: string): string {
  const n = nounOf(name);
  if (!n) return "ce produit";
  if (n.plural) return `ces ${n.gender === "f" ? "petites" : "petits"} ${n.word}`;
  if (LARGE.has(n.word)) return `${n.gender === "f" ? "cette" : vowel(n.word) ? "cet" : "ce"} ${n.word}`;
  return n.gender === "f" ? `cette petite ${n.word}` : `ce petit ${n.word}`;
}
/** "la crème solaire", "le gel visage", "l’huile", or the name alone. */
export function withArticle(name: string): string {
  const n = nounOf(name), low = name.trim().replace(/^./, (c) => c.toLowerCase());
  return !n ? name.trim() : n.plural ? `les ${low}` : vowel(n.word) ? `l’${low}` : n.gender === "f" ? `la ${low}` : `le ${low}`;
}
/** "Elle part", "Il part", "Ils partent" ... and "Ça part" when we are not sure. */
export const leaves = (name: string): string => { const n = nounOf(name); return !n ? "Ça part" : n.plural ? (n.gender === "f" ? "Elles partent" : "Ils partent") : n.gender === "f" ? "Elle part" : "Il part"; };
