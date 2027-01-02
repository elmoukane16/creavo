import type { PageLanguage } from "../storefront/types";

const fr = {
  home: "Accueil", cart: "Panier", saved: "Favoris", help: "Livraison et aide", menu: "Menu", close: "Fermer", back: "Retour", search: "Rechercher", product: "Produit",
  seeAll: "Tout voir", categories: "Catégories", newest: "Nouveautés", featured: "Nos coups de cœur", add: (n: string) => `Ajouter ${n} au panier`, choose: (n: string) => `Choisir ${n}`, added: "Ajouté au panier", full: "Votre panier est plein.",
  save: "Ajouter aux favoris", unsave: "Retirer des favoris", noSaved: "Aucun favori pour le moment.", noSavedText: "Touchez le cœur d’un produit pour le retrouver ici.",
  slides: "À la une", slide: (i: number, n: number) => `Image ${i} sur ${n}`, pause: "Mettre en pause", play: "Lancer le défilement", photos: "Photos du produit", zoom: "Agrandir la photo", photo: (i: number, n: number) => `Photo ${i} sur ${n}`,
  option: { color: "Couleur", size: "Taille", model: "Modèle" }, soldOut: "Épuisé", notMade: "Indisponible", left: (n: number) => (n > 1 ? `Plus que ${n} en stock` : "Plus qu’un en stock"), one: "pièce", many: "pièces",
  howMany: (many: string) => `Combien de ${many} ?`, less: (x: string) => `${x} de moins`, each: "Choisir chaque pièce", same: "Même choix pour toutes", nth: (i: number, one: string) => `${one[0].toUpperCase()}${one.slice(1)} ${i}`,
  trust: ["Appel pour confirmer", "Livraison chez vous", "Vous payez à la réception"],
  order: "Commander", confirm: "Confirmer", yourOrder: "Votre commande", where: "Où livrer ?", fewer: "Retirer une pièce", more: "Ajouter une pièce", remove: "Retirer",
  addThis: (n: string) => `Ajouter : ${n}`, insteadOf: (p: string, n: string) => `${p} au lieu de ${n}`, free: "Gratuit", also: "Vous aimerez aussi",
  delivery: "Livraison", deliveryFree: "Gratuite", deliveryAsk: "Prix donné à l’appel", atDoor: "Total à la réception", beforeDelivery: "Total, sans la livraison", youSave: "Vous économisez",
  placed: "Commande enregistrée", placedText: "On vous appelle pour confirmer la livraison.", reference: "Numéro de commande", sameParcel: "Il part dans le même colis, sans frais en plus.", with: (n: string) => `${n}, en plus ?`,
  newTotal: "Nouveau total", yes: "Oui, ajouter à mon colis", no: "Non merci, garder ma commande", inParcel: "C’est ajouté à votre colis.", offerGone: "Cette offre n’est plus disponible. Votre commande est bien enregistrée.", keepShopping: "Continuer mes achats", seeAgain: "Revoir la page",
  notEnough: "Il n’en reste pas assez en stock. Réduisez la quantité.", zero: "Cette commande ne peut pas être envoyée à 0.", changed: "Un prix a changé. Vérifiez le nouveau total, puis confirmez à nouveau.", gone: "Un produit n’est plus disponible. Nous l’avons retiré.",
  tried: "Impossible de calculer le total. Vérifiez votre connexion.", retry: "Réessayer", missingPage: "Cette page n’est plus disponible.", description: "Description", benefits: "Les avantages", features: "Caractéristiques",
  iOrder: "Je commande", payLater: "Vous payez à la réception", orderNow: "Commander maintenant", weCall: "On vous appelle pour confirmer.", receive: "Recevoir ma commande", yourChoice: "Votre choix", yourOffer: "Choisissez votre offre", howTo: "Comment l’utiliser", questions: "Vos questions", without: "Sans", withIt: "Avec", inBox: "Dans le colis",
};
const en: typeof fr = {
  home: "Home", cart: "Cart", saved: "Saved", help: "Delivery and help", menu: "Menu", close: "Close", back: "Back", search: "Search", product: "Product",
  seeAll: "See all", categories: "Categories", newest: "New in", featured: "Our favourites", add: (n) => `Add ${n} to the cart`, choose: (n) => `Choose ${n}`, added: "Added to your cart", full: "Your cart is full.",
  save: "Save this product", unsave: "Remove from saved", noSaved: "Nothing saved yet.", noSavedText: "Tap the heart on a product to find it here.",
  slides: "Highlights", slide: (i, n) => `Picture ${i} of ${n}`, pause: "Pause", play: "Play", photos: "Product photos", zoom: "Enlarge the photo", photo: (i, n) => `Photo ${i} of ${n}`,
  option: { color: "Colour", size: "Size", model: "Model" }, soldOut: "Sold out", notMade: "Not available", left: (n) => `Only ${n} left`, one: "piece", many: "pieces",
  howMany: (many) => `How many ${many}?`, less: (x) => `${x} less`, each: "Choose each piece", same: "Same choice for all", nth: (i, one) => `${one[0].toUpperCase()}${one.slice(1)} ${i}`,
  trust: ["We call to confirm", "Delivered to you", "You pay on delivery"],
  order: "Order", confirm: "Confirm", yourOrder: "Your order", where: "Where to deliver?", fewer: "Remove one", more: "Add one", remove: "Remove",
  addThis: (n) => `Add: ${n}`, insteadOf: (p, n) => `${p} instead of ${n}`, free: "Free", also: "You may also like",
  delivery: "Delivery", deliveryFree: "Free", deliveryAsk: "Price given on the call", atDoor: "Total on delivery", beforeDelivery: "Total, before delivery", youSave: "You save",
  placed: "Order received", placedText: "We will call you to confirm the delivery.", reference: "Order number", sameParcel: "It goes in the same parcel, at no extra delivery cost.", with: (n) => `Add ${n}?`,
  newTotal: "New total", yes: "Yes, add to my parcel", no: "No thanks, keep my order", inParcel: "It is in your parcel.", offerGone: "This offer has ended. Your order is safely recorded.", keepShopping: "Continue shopping", seeAgain: "See the page again",
  notEnough: "There are not enough left in stock. Lower the quantity.", zero: "This order cannot be sent at 0.", changed: "A price has changed. Check the new total, then confirm again.", gone: "A product is no longer available. We removed it.",
  tried: "The total could not be worked out. Check your connection.", retry: "Try again", missingPage: "This page is no longer available.", description: "Description", benefits: "Benefits", features: "Features",
  iOrder: "I want it", payLater: "You pay on delivery", orderNow: "Order now", weCall: "We call you to confirm.", receive: "Get my order", yourChoice: "Your choice", yourOffer: "Choose your offer", howTo: "How to use it", questions: "Your questions", without: "Without", withIt: "With", inBox: "In the parcel",
};
export const themeLabels: Record<PageLanguage, typeof fr> = { fr, en };
