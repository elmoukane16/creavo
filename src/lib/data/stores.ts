export interface StoreRecord {
  id: string;
  name: string;
  domain: string;
  platform: string;
  status: "Live" | "Needs setup" | "Draft";
  products: number;
  orders30d: number;
  revenue30d: number;
  currency: string;
}

export const stores: StoreRecord[] = [
  { id: "s1", name: "Atlas Home", domain: "atlashome.co", platform: "STORAVID Storefront", status: "Live", products: 38, orders30d: 612, revenue30d: 38420, currency: "USD" },
  { id: "s2", name: "Atlas Studio", domain: "studio.atlashome.co", platform: "STORAVID Storefront", status: "Live", products: 14, orders30d: 203, revenue30d: 11980, currency: "USD" },
  { id: "s3", name: "Atlas Outlet", domain: "outlet-atlas.example.com", platform: "STORAVID Storefront", status: "Needs setup", products: 0, orders30d: 0, revenue30d: 0, currency: "USD" },
];