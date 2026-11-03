import { supabase } from "./supabase";
import { signupSource } from "./source";

export interface SignUpData {
  email: string;
  password: string;
  businessName: string;
  contactName: string;
  phone: string;
  area: string;
  customerType: string;
}

export async function signUp(data: SignUpData) {
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
  });
  if (authError) return { user: null, needsConfirmation: false, error: authError.message };
  if (!authData.user) return { user: null, needsConfirmation: false, error: "Registration failed." };

  // Link the customer profile to the auth user without reusing its primary key.
  const { error: custError } = await supabase.from("customers").insert({
    user_id:       authData.user.id,
    name:          data.contactName,
    business_name: data.businessName,
    phone:         data.phone,
    email:         data.email,
    address:       data.area,
    signup_source: signupSource(),
  });
  if (custError) console.error("Customer profile error:", custError.message);

  // If no session yet, email confirmation is required
  const needsConfirmation = !authData.session;
  return { user: authData.user, needsConfirmation, error: null };
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { user: data.user, session: data.session, error: error?.message ?? null };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function resetPasswordForEmail(email: string) {
  const redirectTo =
    typeof window !== "undefined" ? `${window.location.origin}/account/reset-password` : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  return { error: error?.message ?? null };
}

export async function updatePassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return { error: error?.message ?? null };
}

export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getCurrentSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

// ── 6-digit email codes (immune to Gmail link scanners and cross-browser opens) ──

export async function verifySignupCode(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  return { session: data.session, error: error?.message ?? null };
}

export async function resendSignupCode(email: string) {
  const { error } = await supabase.auth.resend({ type: "signup", email });
  return { error: error?.message ?? null };
}

export async function verifyRecoveryCode(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  return { session: data.session, error: error?.message ?? null };
}
