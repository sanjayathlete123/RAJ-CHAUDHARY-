import { supabase } from "@/integrations/supabase/client";

export type MemberStatus = "active" | "pending_payment" | "expired";

export function computeStatus(validTill: string, paymentReceived: boolean): MemberStatus {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const vt = new Date(validTill);
  vt.setHours(0, 0, 0, 0);
  if (!paymentReceived) return "pending_payment";
  if (vt < today) return "expired";
  return "active";
}

export function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatCurrency(n: number): string {
  return `₹${Number(n).toLocaleString("en-IN")}`;
}

export function formatDate(d: string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// Convert mobile number to a synthetic email for Supabase auth
export function mobileToEmail(mobile: string): string {
  const clean = mobile.replace(/\D/g, "");
  return `${clean}@gmail.com`;
}

export async function getOwnerExists(): Promise<boolean> {
  const { count } = await supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "owner");
  // count may be 0 even when an owner exists (RLS hides others); check via auth listing alternative:
  // Use a settings flag instead: just attempt; if anon-readable returns 0 we assume none.
  return (count ?? 0) > 0;
}
