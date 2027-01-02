/** What the page says when the merchant wrote nothing else: short spoken sentences, as on the phone. */
import type { PageLanguage } from "../storefront/types";
import { leaves, nounOf, thisOne, withArticle } from "./nouns.ts";

export interface Voice { tu?: boolean; we?: boolean }
export interface Guarantee { cod?: boolean; open?: boolean; damaged?: boolean; exchange?: number; whatsapp?: boolean }

export function wordsOf(language: PageLanguage, { tu = false, we = false }: Voice = {}, /** The product, so "celle-ci" and "la mienne" agree with it. */ product = "") {
  if (language === "en") {
    const me = we ? "us" : "me", I = we ? "We" : "I";
    return {
      order: "I’ll order it", pay: "you pay on delivery", payLong: "You pay on delivery", today: "Today", withThis: "With this one", show: `Let ${me} show you`, want: "Yes, I want mine", reviews: "They received it, they tell you",
      howMany: "How many would you like?", where: `Tell ${me} where to deliver`, send: "Yes, I’m ordering it", call: `${I} call you before delivering.`, more: "Want to know more?", change: "Change", done: "OK", place: "City and address",
      placed: "Order received", placedCall: `${I} will call you to confirm the delivery.`, sameParcel: () => "It goes in the same parcel, at no extra cost.", withExtra: (name: string) => `Shall ${I} add the ${name.toLowerCase()}?`,
      steps: "Three steps, that’s all", forYou: "It’s for you if…", imagine: "Imagine tomorrow morning", benefits: "What it changes for you", when: "When do I receive my order?", features: "Size and care", box: "What is in the parcel", watch: "Watch it work", yours: (what: string) => `Your ${what.toLowerCase()}`, inParcel: "In the parcel", forEach: (one: string) => `For each ${one}:`, delivered: "delivered order", reviewCount: (n: number) => `${n} reviews`, review: (i: number, n: number) => `Review ${i} of ${n}`,
      delivery: "Delivery", returns: "Returns", terms: "Conditions", privacy: "Privacy", privacyText: "Your name, phone and address are used only to deliver this order. They are shared with the seller and nobody else here.", panel: "Order form", close: "Close",
      cod: "You pay nothing now", open: "You look first, then you pay", damaged: "Damaged? Don’t pay for it", exchange: (d: number) => `You can exchange it within ${d} days`, whatsapp: "A question? Write on WhatsApp",
    };
  }
  const n = nounOf(product), agree = (m: string, f: string, ms: string, fs: string) => (n?.plural ? (n.gender === "f" ? fs : ms) : n?.gender === "f" ? f : m);
  const vous = (v: string, t: string) => (tu ? t : v), moi = we ? "nous" : "moi", je = we ? "On" : "Je";
  return {
    order: "Je commande", pay: vous("vous payez à la réception", "tu paies à la réception"), payLong: vous("Vous payez à la réception", "Tu paies à la réception"), today: "Aujourd’hui", withThis: `Avec ${agree("celui-ci", "celle-ci", "ceux-ci", "celles-ci")}`, show: vous(`Laissez-${moi} vous le montrer`, `Laisse-${moi} te le montrer`), want: `Oui, je veux ${agree("le mien", "la mienne", "les miens", "les miennes")}`, reviews: `Ils l${agree("’ont reçu", "’ont reçue", "es ont reçus", "es ont reçues")}, ils en parlent`,
    howMany: vous("Vous en prenez combien ?", "Tu en prends combien ?"), where: vous(`Dites-${moi} où vous livrer`, `Dis-${moi} où te livrer`), send: `Oui, je ${agree("le", "la", "les", "les")} commande`, call: vous(`${je} vous appelle avant de livrer.`, `${je} t’appelle avant de livrer.`), more: vous("Vous voulez en savoir plus ?", "Tu veux en savoir plus ?"), change: "Changer", done: "C’est bon", place: "Ville et adresse",
    placed: "Commande enregistrée", placedCall: vous(`${je} vous appelle pour confirmer la livraison.`, `${je} t’appelle pour confirmer la livraison.`), sameParcel: (name: string) => `${leaves(name)} dans le même colis, sans frais en plus.`, withExtra: (name: string) => (nounOf(name) ? `${je} ${vous("vous", "te")} ${we ? "met" : "mets"} aussi ${withArticle(name)} ?` : `${name}, en plus ?`),
    steps: "Trois étapes, et c’est fait", forYou: vous("C’est pour vous si…", "C’est pour toi si…"), imagine: vous("Imaginez demain matin", "Imagine demain matin"), benefits: vous("Ce que ça change pour vous", "Ce que ça change pour toi"), when: "Je reçois ma commande quand ?", features: "Taille et entretien", box: "Ce qu’il y a dans le colis", watch: "Voir la démonstration", yours: (what: string) => vous(`Votre ${what.toLowerCase()}`, "Fais ton choix"), inParcel: "Dans le colis", forEach: (one: string) => `Pour chaque ${one} :`, delivered: "commande livrée", reviewCount: (n: number) => `${n} avis`, review: (i: number, n: number) => `Avis ${i} sur ${n}`,
    delivery: "Livraison", returns: "Retours", terms: "Conditions", privacy: "Confidentialité", privacyText: vous("Votre nom, votre téléphone et votre adresse servent seulement à livrer cette commande. Ils sont transmis au vendeur, à personne d’autre ici.", "Ton nom, ton téléphone et ton adresse servent seulement à livrer cette commande. Ils sont transmis au vendeur, à personne d’autre ici."), panel: "Formulaire de commande", close: "Fermer",
    cod: vous("Vous ne payez rien maintenant", "Tu ne paies rien maintenant"), open: vous("Vous regardez, puis vous payez", "Tu regardes, puis tu paies"), damaged: vous("Abîmé ? Ne le payez pas", "Abîmé ? Ne le paie pas"), exchange: (d: number) => vous(`Vous pouvez l’échanger sous ${d} jours`, `Tu peux l’échanger sous ${d} jours`), whatsapp: vous("Une question ? Écrivez sur WhatsApp", "Une question ? Écris sur WhatsApp"),
  };
}
export type Words = ReturnType<typeof wordsOf>;
/** Only what the merchant ticked, in the order a buyer asks. */
export const promises = (g: Guarantee | undefined, w: Words): string[] => [g?.cod && w.cod, g?.open && w.open, g?.damaged && w.damaged, g?.exchange ? w.exchange(g.exchange) : false, g?.whatsapp && w.whatsapp].filter((x): x is string => !!x);

/** The opening before the merchant tells more: a plain question for this kind of product. It promises nothing about the product itself. */
const OPENINGS: Record<PageLanguage, Record<Kind, [string, string]>> = {
  fr: { gadget: ["Vous cherchez un objet vraiment pratique ?", "Tu cherches un objet vraiment pratique ?"], beauty: ["Vous cherchez un soin simple ?", "Tu cherches un soin simple ?"], home: ["Il vous manque quelque chose à la maison ?", "Il te manque quelque chose à la maison ?"], clothes: ["Vous cherchez une tenue pour tous les jours ?", "Tu cherches une tenue pour tous les jours ?"], child: ["Vous cherchez quelque chose pour votre enfant ?", "Tu cherches quelque chose pour ton enfant ?"] },
  en: { gadget: ["Looking for something really handy?", ""], beauty: ["Looking for simple care?", ""], home: ["Is something missing at home?", ""], clothes: ["Looking for something to wear every day?", ""], child: ["Looking for something for your child?", ""] },
};
export const openingOf = (language: PageLanguage, kind: Kind, name: string, { tu = false }: Voice = {}) => ({
  title: OPENINGS[language][kind][language === "fr" && tu ? 1 : 0], text: language === "en" ? "Then take a good look at this one." : `Alors ${tu ? "regarde" : "regardez"} bien ${thisOne(name)}.` });
const KIND_OF: Record<string, Kind> = { "Beauty & Personal Care": "beauty", "Health & Wellness": "beauty", "Home & Kitchen": "home", "Pets": "home", "Fashion & Accessories": "clothes", "Baby & Kids": "child" };
export const kindOf = (category: string): Kind => KIND_OF[category] ?? "gadget";

/** Sentences to start from, by kind of product. Shown in grey in the guide, never saved or published. French and English like the guide. */
export const KINDS = [{ id: "gadget", label: "Gadget" }, { id: "beauty", label: "Beauty" }, { id: "home", label: "Home" }, { id: "clothes", label: "Clothing" }, { id: "child", label: "Child" }] as const;
export type Kind = (typeof KINDS)[number]["id"];
type Example = { hook: string; problem: [string, string]; change: [string, string]; use: string; ask: string; box: string };
export const EXAMPLES: Record<"fr" | "en", Record<Kind, Example>> = {
  fr: {
    gadget: { hook: "Vous aimez les jus frais, mais pas la vaisselle ?", problem: ["Il est gros, alors vous ne le sortez jamais", "Un seul verre, et l’évier est plein"], change: ["Lui, vous le glissez dans votre sac", "Là, vous rincez, et c’est fini"], use: "Vous mettez vos fruits, vous appuyez, vous buvez.", ask: "Il tient combien de temps, la batterie ?", box: "Le mixeur, le câble, la notice" },
    beauty: { hook: "Votre crème colle dès qu’il fait chaud ?", problem: ["Ça brille et ça colle au bout d’une heure", "Cinq pots ouverts, aucun fini"], change: ["Là, trois gouttes et c’est absorbé", "Un seul flacon, matin et soir"], use: "Trois gouttes, vous massez, c’est tout.", ask: "Ça va aux peaux sensibles ?", box: "Le flacon et la notice" },
    home: { hook: "Vous cherchez encore vos clés ce matin ?", problem: ["Tout traîne sur la table", "Dix minutes à chercher"], change: ["Là, chaque chose a sa place", "Vous voyez tout d’un coup d’œil"], use: "Vous le posez, vous rangez, c’est prêt.", ask: "Il faut percer le mur ?", box: "L’organiseur et ses fixations" },
    clothes: { hook: "Ce pantalon vous serre quand vous êtes assis ?", problem: ["Il marque à la taille", "Il se froisse dans la journée"], change: ["Celui-ci suit vos mouvements", "Le soir, il est comme le matin"], use: "Vous l’enfilez et vous l’oubliez.", ask: "Je prends quelle taille ?", box: "Le pantalon, dans son sachet" },
    child: { hook: "Le repas finit toujours par terre ?", problem: ["L’assiette se renverse", "Vous lavez le sol trois fois par jour"], change: ["Celle-ci reste collée à la table", "Un coup d’éponge, et c’est propre"], use: "Vous la posez, vous appuyez, elle ne bouge plus.", ask: "C’est à partir de quel âge ?", box: "L’assiette et la cuillère" },
  },
  en: {
    gadget: { hook: "You love fresh juice, but not the washing up?", problem: ["It’s big, so you never take it out", "One glass, and the sink is full"], change: ["This one slips into your bag", "Here you rinse it, and it’s done"], use: "Fruit in, press, drink.", ask: "How long does the battery last?", box: "The blender, the cable, the guide" },
    beauty: { hook: "Does your cream feel sticky in the heat?", problem: ["Shiny and sticky after an hour", "Five open jars, none finished"], change: ["Three drops and it’s absorbed", "One bottle, morning and night"], use: "Three drops, massage, that’s all.", ask: "Is it fine for sensitive skin?", box: "The bottle and the guide" },
    home: { hook: "Still looking for your keys this morning?", problem: ["Everything lies on the table", "Ten minutes of searching"], change: ["Each thing has its place", "You see it all at a glance"], use: "Put it down, tidy up, done.", ask: "Do I need to drill?", box: "The organiser and its fixings" },
    clothes: { hook: "Do these trousers pinch when you sit?", problem: ["They mark your waist", "They crease during the day"], change: ["These move with you", "In the evening they look like morning"], use: "Put them on and forget them.", ask: "Which size do I take?", box: "The trousers, in their bag" },
    child: { hook: "Does dinner always end on the floor?", problem: ["The plate tips over", "You clean the floor three times a day"], change: ["This one stays on the table", "One wipe and it’s clean"], use: "Put it down, press, it stays.", ask: "From what age?", box: "The plate and the spoon" },
  },
};

/** The page a buyer opens from a review link. */
export const reviewWords = {
  fr: { title: "Alors, il est comment ?", closed: "Ce lien ne fonctionne plus.", thanks: "Merci, c’est noté.", product: "Votre avis sur", stars: "Votre note", star: (n: number) => `${n} sur 5`, words: "Avec vos mots", name: "Prénom", city: "Ville (facultatif)", consent: "J’accepte que mon prénom, ma ville et mon avis soient affichés.", send: "Envoyer mon avis", bad: "Il manque la note, quelques mots ou votre prénom.", failed: "L’avis n’a pas pu être envoyé. Réessayez." },
  en: { title: "So, how is it?", closed: "This link no longer works.", thanks: "Thank you, we have it.", product: "Your review of", stars: "Your score", star: (n: number) => `${n} out of 5`, words: "In your own words", name: "First name", city: "City (optional)", consent: "I agree that my first name, my city and my review are shown.", send: "Send my review", bad: "The score, a few words or your first name is missing.", failed: "The review could not be sent. Try again." },
};
