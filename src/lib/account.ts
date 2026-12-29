/** What the browser is told about the signed-in user. Display only: every check happens again on the server. */
export interface Account {
  configured: boolean;
  signedIn: boolean;
  email: string | null;
  isOwner: boolean;
  /** Null for the owner (unlimited) and when signed out. */
  balance: number | null;
}
