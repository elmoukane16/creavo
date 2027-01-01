export interface UserProfile {
  id: string;
  fullName: string;
  firstName: string;
  email: string;
  avatarUrl: string | null;
}

export const DEMO_USER: UserProfile = { id: "demo-user", fullName: "Demo User", firstName: "Demo", email: "demo@example.com", avatarUrl: null };

export function profileOf(id: string, email: string | undefined, metadata: Record<string, unknown> | undefined): UserProfile {
  const fullName = String(metadata?.full_name || (email ?? "").split("@")[0]);
  return { id, fullName, firstName: fullName.split(" ")[0], email: email ?? "", avatarUrl: null };
}
