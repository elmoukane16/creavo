import {
  LayoutDashboard, Package, Clapperboard, Film, Globe, ImageIcon, PenLine,
  FileText, ShieldCheck, Store, ShoppingBag, Users, CreditCard, Settings, Rocket, Telescope, Images, BarChart3, Plug, type LucideIcon,
} from "lucide-react";
import { isHidden } from "./hidden.ts";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

const everyGroup: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard, description: "Overview of your orders, products and videos" },
      { label: "Product Research", href: "/research", icon: Telescope, description: "Find and score products before you buy stock" },
      { label: "AI Product Launch", href: "/launch", icon: Rocket, description: "From product photos to a saved product and draft page" },
      { label: "AI UGC Studio", href: "/ugc-studio", icon: Clapperboard, description: "Create creator-style UGC videos" },
      { label: "Video Editor", href: "/video-studio", icon: Film, description: "Turn products into cinematic videos" },
      { label: "Products", href: "/products", icon: Package, description: "Manage your catalog and AI assets" },
      { label: "Orders", href: "/orders", icon: ShoppingBag, description: "Track and fulfil customer orders" },
      { label: "Landing pages", href: "/landing-pages", icon: Store, description: "One-product pages your buyers order from" },
      { label: "Settings", href: "/settings", icon: Settings, description: "Profile, brand kit and integrations" },
    ],
  },
  {
    label: "More tools",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3, description: "Sales by product, country and source" },
      { label: "Media Library", href: "/media", icon: Images, description: "Your images and videos, ready to reuse" },
      { label: "Image Studio", href: "/image-studio", icon: ImageIcon, description: "Generate product and ad imagery" },
      { label: "Copywriter", href: "/copywriter", icon: PenLine, description: "Write ads, product pages and emails" },
      { label: "Product descriptions", href: "/product-description", icon: FileText, description: "Generate descriptions from a saved product" },
      { label: "My stores", href: "/stores", icon: Globe, description: "Your stores and their online shops" },
      { label: "Customers", href: "/customers", icon: Users, description: "People who ordered from you" },
      { label: "Integrations", href: "/integrations/google-sheets", icon: Plug, description: "Send your orders to Google Sheets" },
      { label: "Billing", href: "/billing", icon: CreditCard, description: "Plan, credits and invoices" },
    ],
  },
];

/** What the menu, the search and the phone bar show. */
export const navGroups: NavGroup[] = everyGroup.map((g) => ({ ...g, items: g.items.filter((i) => !isHidden(i.href)) })).filter((g) => g.items.length > 0);

/** Only listed for the owner account. The page and its data check that again on the server. */
export const ownerItem: NavItem = { label: "AI usage", href: "/owner", icon: ShieldCheck, description: "AI use and cost" };

/** Screens whose title sits in the header, over the light-gray workspace, with the line shown under it. */
export const headerTitles: Record<string, string> = {
  "/": "", // the welcome message
  "/orders": "Call and confirm",
};

export const allNavItems = navGroups.flatMap((g) => g.items);

/** The tab bar on phones, in order, with names short enough for the smallest screen. */
export const phoneTabs = ([
  ["/", "Home", "Accueil"], ["/orders", "Orders", "Commandes"], ["/customers", "Customers", "Clients"],
  ["/products", "Products", "Produits"], ["/landing-pages", "Landing pages", "Landing pages"], ["/stores", "Shops", "Boutiques"],
] as const).map(([href, en, fr]) => ({ ...allNavItems.find((i) => i.href === href)!, tab: { en, fr } }));

export function findNavItem(pathname: string) {
  return [...allNavItems, ownerItem].find((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href)));
}
