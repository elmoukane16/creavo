import {
  LayoutDashboard, Package, Clapperboard, Film, ImageIcon, PenLine,
  LayoutTemplate, FileText, Store, ShoppingBag, Users, CreditCard, Settings, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/", icon: LayoutDashboard, description: "Performance across your stores and creative tools" },
      { label: "Products", href: "/products", icon: Package, description: "Manage your catalog and AI assets" },
    ],
  },
  {
    label: "AI Studio",
    items: [
      { label: "AI UGC Studio", href: "/ugc-studio", icon: Clapperboard, description: "Create creator-style UGC videos" },
      { label: "AI Video Studio", href: "/video-studio", icon: Film, description: "Turn products into cinematic videos" },
      { label: "AI Image Studio", href: "/image-studio", icon: ImageIcon, description: "Generate product and ad imagery" },
      { label: "AI Copywriter", href: "/copywriter", icon: PenLine, description: "Write ads, product pages and emails" },
      { label: "AI Product Description", href: "/product-description", icon: FileText, description: "Generate descriptions from a saved product" },
    ],
  },
  {
    label: "Sell",
    items: [
      { label: "Landing Page Builder", href: "/landing-pages", icon: LayoutTemplate, description: "Build high-converting product pages" },
      { label: "My Stores", href: "/stores", icon: Store, description: "Connected storefronts and domains" },
      { label: "Orders", href: "/orders", icon: ShoppingBag, description: "Track and fulfil customer orders" },
      { label: "Customers", href: "/customers", icon: Users, description: "People who ordered from you" },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Billing", href: "/billing", icon: CreditCard, description: "Plan, credits and invoices" },
      { label: "Settings", href: "/settings", icon: Settings, description: "Profile, brand kit and integrations" },
    ],
  },
];

export const allNavItems = navGroups.flatMap((g) => g.items);

export function findNavItem(pathname: string) {
  return allNavItems.find((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href)));
}