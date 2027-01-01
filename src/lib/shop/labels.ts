import { slugify } from "../products/slug.ts";
import type { PageLanguage } from "../storefront/types";

const fr = {
  home: "Accueil", all: "Tous les produits", search: "Rechercher un produit", searchButton: "Rechercher", cart: "Panier", menu: "Rayons",
  featured: "Nos coups de cœur", categories: "Nos rayons", newest: "Nouveautés", about: "À propos", steps: "Commander est simple",
  step1: "Choisissez vos produits et passez commande.", step2: "Nous vous appelons pour confirmer.", step3: "Vous payez à la livraison.",
  shopNow: "Voir les produits", seeAll: "Tout voir", soldOut: "Épuisé", sort: "Trier par", results: (n: number) => (n > 1 ? `${n} produits` : `${n} produit`),
  sorts: { featured: "Sélection", newest: "Nouveautés", price_asc: "Prix croissant", price_desc: "Prix décroissant" },
  none: "Aucun produit trouvé.", previous: "Page précédente", next: "Page suivante", page: (a: number, b: number) => `Page ${a} sur ${b}`,
  choose: "Choisissez votre modèle", from: "à partir de", add: "Ajouter au panier", added: "Ajouté au panier.", full: "Votre panier contient déjà 20 produits différents.", viewCart: "Voir le panier",
  features: "Caractéristiques", photo: (n: number) => `Photo ${n}`,
  empty: "Votre panier est vide.", remove: "Retirer", total: "Total", checkout: "Commander", backToCart: "Modifier le panier", summary: "Votre commande",
  gone: (names: string) => `Plus disponible, retiré du panier : ${names}.`, goneUnknown: "un produit",
  priceChanged: "Un prix a changé. Vérifiez le nouveau total, puis confirmez à nouveau.",
  notSaved: "Votre navigateur ne peut pas garder ce panier. Il sera perdu si vous fermez la page.",
  loadFailed: "Impossible de vérifier les prix. Vérifiez votre connexion.", retry: "Réessayer", loading: "Chargement…",
  info: "Livraison et retours", delivery: "Livraison", returns: "Retours", contact: "Contact", phone: "Téléphone", cod: "Paiement à la livraison",
  continue: "Continuer mes achats", badCart: "Ce panier ne peut pas être envoyé. Vérifiez les quantités.",
};
const en: typeof fr = {
  home: "Home", all: "All products", search: "Search for a product", searchButton: "Search", cart: "Cart", menu: "Categories",
  featured: "Featured", categories: "Categories", newest: "New in", about: "About us", steps: "Ordering is simple",
  step1: "Choose your products and place your order.", step2: "We call you to confirm.", step3: "You pay on delivery.",
  shopNow: "See the products", seeAll: "See all", soldOut: "Sold out", sort: "Sort by", results: (n: number) => (n === 1 ? "1 product" : `${n} products`),
  sorts: { featured: "Featured", newest: "Newest", price_asc: "Price, low to high", price_desc: "Price, high to low" },
  none: "No products found.", previous: "Previous page", next: "Next page", page: (a: number, b: number) => `Page ${a} of ${b}`,
  choose: "Choose an option", from: "from", add: "Add to cart", added: "Added to your cart.", full: "Your cart already holds 20 different products.", viewCart: "View cart",
  features: "Features", photo: (n: number) => `Photo ${n}`,
  empty: "Your cart is empty.", remove: "Remove", total: "Total", checkout: "Check out", backToCart: "Edit cart", summary: "Your order",
  gone: (names: string) => `No longer available, removed from your cart: ${names}.`, goneUnknown: "a product",
  priceChanged: "A price has changed. Check the new total, then confirm again.",
  notSaved: "Your browser cannot keep this cart. It will be lost if you close the page.",
  loadFailed: "The prices could not be checked. Check your connection.", retry: "Try again", loading: "Loading…",
  info: "Delivery and returns", delivery: "Delivery", returns: "Returns", contact: "Contact", phone: "Phone", cod: "Cash on delivery",
  continue: "Continue shopping", badCart: "This cart cannot be sent. Check the quantities.",
};
export const shopLabels: Record<PageLanguage, typeof fr> = { fr, en };

const CATEGORY_FR: Record<string, string> = {
  "Home & Kitchen": "Maison et cuisine", "Beauty & Personal Care": "Beauté et soins", "Fashion & Accessories": "Mode et accessoires",
  "Electronics": "Électronique", "Health & Wellness": "Santé et bien-être", "Fitness & Sports": "Sport et fitness", "Baby & Kids": "Bébé et enfants",
  "Pets": "Animaux", "Car Accessories": "Accessoires auto", "Tools & Gadgets": "Outils et gadgets", "Other": "Autres",
};
export const categoryName = (category: string, language: PageLanguage) => (language === "fr" && CATEGORY_FR[category]) || category;
export const categorySlug = (category: string) => slugify(category);
