export interface UserProfile {
  id: string;
  fullName: string;
  firstName: string;
  email: string;
  avatarUrl: string | null;
}

/**
 * Integration point for authentication. Replace the body with the Supabase session user
 * (e.g. createServerClient(...).auth.getUser()) and map it to UserProfile.
 * Until then a neutral placeholder profile is returned.
 */
export async function getCurrentUser(): Promise<UserProfile> {
  return {
    id: "demo-user",
    fullName: "Demo User",
    firstName: "Demo",
    email: "demo@example.com",
    avatarUrl: null,
  };
}