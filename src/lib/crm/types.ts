export interface CrmCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  tags: string[];
  followUpOn: string | null; // yyyy-mm-dd
  followUpNote: string;
  createdAt: string;
}

export const NOTE_KINDS = ["note", "call", "message", "follow_up"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export interface CustomerNote {
  id: string;
  customerId: string;
  kind: NoteKind;
  body: string;
  createdAt: string;
}

/** What a new or imported customer needs; the database derives the rest. */
export type NewCustomer = Pick<CrmCustomer, "name" | "phone" | "email" | "city" | "address" | "tags">;
