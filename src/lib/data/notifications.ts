export interface NotificationItem { id: string; title: string; body: string; when: string; read: boolean; href: string }

export const notifications: NotificationItem[] = [
  { id: "n1", title: "New order #CR-10482", body: "Sofia Marchetti placed an order for $212.", when: "5 min ago", read: false, href: "/orders" },
  { id: "n2", title: "Video ready", body: "Pour-Over unboxing finished generating.", when: "12 min ago", read: false, href: "/ugc-studio" },
  { id: "n3", title: "Low stock", body: "Glass Carafe & Tumbler has 9 units left.", when: "2 h ago", read: false, href: "/products" },
  { id: "n4", title: "Credits renewed", body: "Your Growth plan credits reset on Dec 1.", when: "18 days ago", read: true, href: "/billing" },
];