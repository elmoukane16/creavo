export type OrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered" | "Refunded";

export interface Order {
  id: string;
  customer: string;
  email: string;
  date: string; // ISO
  items: number;
  total: number;
  status: OrderStatus;
  payment: "Paid" | "Pending" | "Refunded";
  store: string;
}

export const orders: Order[] = [
  { id: "#CR-10482", customer: "Sofia Marchetti", email: "sofia.m@example.com", date: "2026-12-19", items: 2, total: 212, status: "Processing", payment: "Paid", store: "Atlas Home" },
  { id: "#CR-10481", customer: "Daniel Okafor", email: "d.okafor@example.com", date: "2026-12-19", items: 1, total: 64, status: "Pending", payment: "Pending", store: "Atlas Home" },
  { id: "#CR-10480", customer: "Lena Hoffmann", email: "lena.h@example.com", date: "2026-12-18", items: 3, total: 178, status: "Shipped", payment: "Paid", store: "Atlas Studio" },
  { id: "#CR-10479", customer: "Marcus Lee", email: "marcus.lee@example.com", date: "2026-12-18", items: 1, total: 148, status: "Shipped", payment: "Paid", store: "Atlas Home" },
  { id: "#CR-10478", customer: "Priya Natarajan", email: "priya.n@example.com", date: "2026-12-17", items: 4, total: 236, status: "Delivered", payment: "Paid", store: "Atlas Home" },
  { id: "#CR-10477", customer: "Tom Williams", email: "tom.w@example.com", date: "2026-12-17", items: 1, total: 32, status: "Delivered", payment: "Paid", store: "Atlas Home" },
  { id: "#CR-10476", customer: "Chloé Dubois", email: "chloe.d@example.com", date: "2026-12-16", items: 2, total: 97, status: "Refunded", payment: "Refunded", store: "Atlas Studio" },
  { id: "#CR-10475", customer: "Omar Haddad", email: "omar.h@example.com", date: "2026-12-16", items: 2, total: 118, status: "Delivered", payment: "Paid", store: "Atlas Studio" },
  { id: "#CR-10474", customer: "Grace Kim", email: "grace.kim@example.com", date: "2026-12-15", items: 1, total: 59, status: "Delivered", payment: "Paid", store: "Atlas Studio" },
  { id: "#CR-10473", customer: "Jonas Berg", email: "jonas.b@example.com", date: "2026-12-14", items: 5, total: 301, status: "Delivered", payment: "Paid", store: "Atlas Home" },
];