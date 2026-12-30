/** Words a failed password change. `code` is Supabase's error code. */
export function passwordChangeMessage(code: string | undefined): string {
  if (code === "same_password") return "Choose a password different from your current one.";
  return "Could not change the password. Open the link from your email again.";
}
