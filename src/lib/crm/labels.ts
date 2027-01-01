import type { AppLanguage } from "../language";

const en = {
  title: "Customers", intro: "Everyone who has ordered from you, and the contacts you add.", language: "Language",
  add: "Add customer", importCsv: "Import CSV", exportCsv: "Export CSV", importFile: "CSV file to import",
  overview: "Overview", totals: { total: "Customers", new: "New", returning: "Returning", multiple: "Several orders", orders: "Orders", due: "Follow-ups due" },
  totalsHint: "New: ordered on one day. Returning: ordered again on another day.",
  segments: { all: "Everyone", new: "New", returning: "Returning", multiple: "Several orders", delivered: "Received a delivery", risk: "Never delivered", none: "No order yet", due: "Follow-up due" } as Record<string, string>,
  sorts: { recent: "Latest order", added: "Recently added", orders: "Most orders", spent: "Highest spending", name: "Name" } as Record<string, string>,
  status: { new: "New", returning: "Returning", none: "No order yet" },
  search: "Search name or phone", searchLabel: "Search customers", filters: "Filter and sort", group: "Group", tag: "Tag", anyTag: "Any tag", sortBy: "Sort by",
  clear: "Clear filters", show: (n: number) => (n === 1 ? "Show 1 customer" : `Show ${n} customers`), found: (n: number) => (n === 1 ? "1 customer" : `${n} customers`), more: "Show more",
  orders: (n: number) => (n === 1 ? "1 order" : `${n} orders`), noPaid: "Nothing paid yet", followUpOn: (d: string) => `Follow up: ${d}`,
  columns: { customer: "Customer", city: "City", tags: "Tags", orders: "Orders", delivered: "Delivered", last: "Last order", paid: "Paid", actions: "Actions" },
  loadFailed: "Could not load your customers", retry: "Try again", loading: "Loading customers",
  empty: "No customers yet", emptyText: "They are added automatically when an order includes a phone number. You can also add or import them.",
  noMatch: "No customers match", noMatchText: "Try another search or filter.",
  imported: (added: number, already: number, skipped: number) => `${added} added. ${already} already in your list. ${skipped} skipped (no name or phone, or repeated).`,
  tooBig: "Choose a CSV file under 1 MB.",
  form: { title: "Add a customer", name: "Name", phone: "Phone, with country code", email: "Email", city: "City", address: "Address", tags: "Tags, separated by commas", missing: "Enter a name and a phone number with at least 6 digits.", adding: "Adding…", cancel: "Cancel", save: "Save", saving: "Saving…", close: "Close" },
  call: "Call", back: "All customers", since: (d: string) => `Customer since ${d}`, notFound: "Customer not found", notFoundText: "They may have been deleted.", profileFailed: "Could not load this customer",
  whatsapp: {
    title: "Open WhatsApp", choose: "This number has no country code. Choose the country, so WhatsApp opens the right person.",
    country: "Country", select: "Select a country", will: (n: string) => `WhatsApp will open ${n}.`, bad: "This number does not look right for that country.", open: "Open WhatsApp",
  },
  stats: { orders: "Orders", delivered: "Delivered", lost: "Cancelled / returned", paid: "Paid", ordered: "Ordered in total", last: "Last order" },
  groups: "Groups",
  tagsTitle: "Tags", noTags: "No tags yet.", addTag: "New tag", addTagButton: "Add", removeTag: (t: string) => `Remove tag ${t}`, suggest: (t: string) => `Add tag ${t}`, tagLimit: "A customer can have 12 tags.",
  followUp: {
    title: "Follow-up", none: "No follow-up planned.", create: "Plan a follow-up", edit: "Change", date: "Date", about: "About", aboutHint: "e.g. Ask if the parcel arrived",
    tomorrow: "Tomorrow", days: "In 3 days", week: "In a week", due: "Due", done: "Mark as done", doneNote: "Followed up", planned: "Follow-up planned.", closed: "Follow-up done.", pickDate: "Choose a date.",
  },
  history: {
    title: "Notes and contact history", kinds: { note: "Note", call: "Phone call", message: "Message", follow_up: "Follow-up done" }, kind: "Kind of contact", placeholder: "What happened?",
    add: "Add to history", added: "Added to the history.", none: "Nothing recorded yet.", noFollowUps: "No follow-up done yet.", all: "All", followUps: "Follow-ups", remove: "Delete this note", removeTitle: "Delete this note?", removeText: "It is removed from this customer's history.",
  },
  details: { title: "Contact details", edit: "Edit", editTitle: "Edit details", none: "Not given", phone: "Phone", phoneFixed: "The phone number links this customer to their orders, so it cannot be changed here.", enterName: "Enter a name.", saved: "Saved." },
  orderHistory: { title: "Order history", none: "No order yet.", order: "Order", items: (n: number) => (n === 1 ? "1 item" : `${n} items`), from: { store: "Online shop", landing: "Landing page", manual: "Added by you" }, open: (r: string) => `Open order ${r}` },
  orderStatus: { pending: "Pending", confirmed: "Confirmed", processing: "Processing", shipped: "Shipped", delivered: "Delivered", returned: "Returned", cancelled: "Cancelled", refunded: "Refunded" } as Record<string, string>,
  remove: { button: "Delete customer", title: "Delete this customer?", text: (n: string) => `${n} and your notes about them are removed. Their orders are kept until you delete them.`, confirm: "Delete", label: (n: string) => `Delete customer ${n}` },
};

const fr: typeof en = {
  title: "Clients", intro: "Toutes les personnes qui ont commandé chez vous, et les contacts que vous ajoutez.", language: "Langue",
  add: "Ajouter un client", importCsv: "Importer CSV", exportCsv: "Exporter CSV", importFile: "Fichier CSV à importer",
  overview: "Vue d'ensemble", totals: { total: "Clients", new: "Nouveaux", returning: "Fidèles", multiple: "Plusieurs commandes", orders: "Commandes", due: "Suivis à faire" },
  totalsHint: "Nouveau : a commandé un seul jour. Fidèle : a recommandé un autre jour.",
  segments: { all: "Tous", new: "Nouveaux", returning: "Fidèles", multiple: "Plusieurs commandes", delivered: "Déjà livrés", risk: "Jamais livrés", none: "Sans commande", due: "Suivi à faire" },
  sorts: { recent: "Dernière commande", added: "Ajoutés récemment", orders: "Plus de commandes", spent: "Plus dépensé", name: "Nom" },
  status: { new: "Nouveau", returning: "Fidèle", none: "Sans commande" },
  search: "Nom ou téléphone", searchLabel: "Rechercher un client", filters: "Filtrer et trier", group: "Groupe", tag: "Étiquette", anyTag: "Toutes les étiquettes", sortBy: "Trier par",
  clear: "Effacer les filtres", show: (n) => (n > 1 ? `Afficher ${n} clients` : `Afficher ${n} client`), found: (n) => (n > 1 ? `${n} clients` : `${n} client`), more: "Afficher plus",
  orders: (n) => (n > 1 ? `${n} commandes` : `${n} commande`), noPaid: "Rien de payé", followUpOn: (d) => `Suivi : ${d}`,
  columns: { customer: "Client", city: "Ville", tags: "Étiquettes", orders: "Commandes", delivered: "Livrées", last: "Dernière commande", paid: "Payé", actions: "Actions" },
  loadFailed: "Impossible de charger vos clients", retry: "Réessayer", loading: "Chargement des clients",
  empty: "Aucun client pour l'instant", emptyText: "Ils sont ajoutés automatiquement quand une commande contient un numéro de téléphone. Vous pouvez aussi les ajouter ou les importer.",
  noMatch: "Aucun client trouvé", noMatchText: "Essayez une autre recherche ou un autre filtre.",
  imported: (added, already, skipped) => `Ajoutés : ${added}. Déjà dans votre liste : ${already}. Ignorés : ${skipped} (sans nom ou téléphone, ou en double).`,
  tooBig: "Choisissez un fichier CSV de moins de 1 Mo.",
  form: { title: "Ajouter un client", name: "Nom", phone: "Téléphone, avec l'indicatif du pays", email: "E-mail", city: "Ville", address: "Adresse", tags: "Étiquettes, séparées par des virgules", missing: "Saisissez un nom et un numéro d'au moins 6 chiffres.", adding: "Ajout…", cancel: "Annuler", save: "Enregistrer", saving: "Enregistrement…", close: "Fermer" },
  call: "Appeler", back: "Tous les clients", since: (d) => `Client depuis le ${d}`, notFound: "Client introuvable", notFoundText: "Il a peut-être été supprimé.", profileFailed: "Impossible de charger ce client",
  whatsapp: {
    title: "Ouvrir WhatsApp", choose: "Ce numéro n'a pas d'indicatif. Choisissez le pays pour que WhatsApp ouvre la bonne personne.",
    country: "Pays", select: "Choisissez un pays", will: (n) => `WhatsApp ouvrira le ${n}.`, bad: "Ce numéro ne semble pas correct pour ce pays.", open: "Ouvrir WhatsApp",
  },
  stats: { orders: "Commandes", delivered: "Livrées", lost: "Annulées / retournées", paid: "Payé", ordered: "Total commandé", last: "Dernière commande" },
  groups: "Groupes",
  tagsTitle: "Étiquettes", noTags: "Aucune étiquette.", addTag: "Nouvelle étiquette", addTagButton: "Ajouter", removeTag: (t) => `Retirer l'étiquette ${t}`, suggest: (t) => `Ajouter l'étiquette ${t}`, tagLimit: "Un client peut avoir 12 étiquettes.",
  followUp: {
    title: "Suivi", none: "Aucun suivi prévu.", create: "Prévoir un suivi", edit: "Modifier", date: "Date", about: "Sujet", aboutHint: "ex. Demander si le colis est arrivé",
    tomorrow: "Demain", days: "Dans 3 jours", week: "Dans une semaine", due: "À faire", done: "Marquer comme fait", doneNote: "Suivi effectué", planned: "Suivi prévu.", closed: "Suivi effectué.", pickDate: "Choisissez une date.",
  },
  history: {
    title: "Notes et historique des contacts", kinds: { note: "Note", call: "Appel", message: "Message", follow_up: "Suivi effectué" }, kind: "Type de contact", placeholder: "Que s'est-il passé ?",
    add: "Ajouter à l'historique", added: "Ajouté à l'historique.", none: "Rien pour l'instant.", noFollowUps: "Aucun suivi effectué.", all: "Tout", followUps: "Suivis", remove: "Supprimer cette note", removeTitle: "Supprimer cette note ?", removeText: "Elle sera retirée de l'historique de ce client.",
  },
  details: { title: "Coordonnées", edit: "Modifier", editTitle: "Modifier les coordonnées", none: "Non renseigné", phone: "Téléphone", phoneFixed: "Le numéro relie ce client à ses commandes : il ne peut pas être modifié ici.", enterName: "Saisissez un nom.", saved: "Enregistré." },
  orderHistory: { title: "Historique des commandes", none: "Aucune commande.", order: "Commande", items: (n) => (n > 1 ? `${n} articles` : `${n} article`), from: { store: "Boutique en ligne", landing: "Page de vente", manual: "Ajoutée par vous" }, open: (r) => `Ouvrir la commande ${r}` },
  orderStatus: { pending: "En attente", confirmed: "Confirmée", processing: "En préparation", shipped: "Expédiée", delivered: "Livrée", returned: "Retournée", cancelled: "Annulée", refunded: "Remboursée" },
  remove: { button: "Supprimer le client", title: "Supprimer ce client ?", text: (n) => `${n} et vos notes à son sujet seront supprimés. Ses commandes sont conservées.`, confirm: "Supprimer", label: (n) => `Supprimer le client ${n}` },
};

const ERRORS_FR: Record<string, string> = {
  "Check the name, phone number and text lengths, then save again.": "Vérifiez le nom, le numéro et la longueur des textes, puis enregistrez à nouveau.",
  "A customer with this phone number is already in your list.": "Un client avec ce numéro est déjà dans votre liste.",
  "Accounts are not set up, so nothing can be saved.": "Les comptes ne sont pas configurés : rien ne peut être enregistré.",
  "Could not add the customer.": "Impossible d'ajouter le client.",
  "Could not load your customers.": "Impossible de charger vos clients.",
  "Could not load your orders.": "Impossible de charger vos commandes.",
  "Could not save the customer.": "Impossible d'enregistrer le client.",
  "Could not load this customer.": "Impossible de charger ce client.",
  "Could not load the history.": "Impossible de charger l'historique.",
  "Could not save the note.": "Impossible d'enregistrer la note.",
  "Could not delete the note.": "Impossible de supprimer la note.",
  "Could not delete the customer.": "Impossible de supprimer le client.",
  "Could not import the file. Nothing was added.": "Impossible d'importer le fichier. Rien n'a été ajouté.",
  "The first line needs a name column and a phone column.": "La première ligne doit contenir une colonne nom et une colonne téléphone.",
  "Import at most 2000 customers at a time.": "Importez au maximum 2000 clients à la fois.",
};

export const crmLabels: Record<AppLanguage, typeof en> = { en, fr };

/** The CRM's data code raises English messages; this is what the merchant reads. */
export function crmError(error: unknown, language: AppLanguage): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (language === "en") return message || "Something went wrong. Try again.";
  return ERRORS_FR[message] ?? "Une erreur est survenue. Réessayez.";
}
