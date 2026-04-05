"use server";

import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

let _serviceClient: ReturnType<typeof createSupabaseClient> | null = null;
function getServiceClient() {
  if (!_serviceClient) {
    _serviceClient = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _serviceClient;
}

// Helper: check if current user is superadmin
async function requireSuperadmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated", supabase: null, user: null };
  }

  // Verify role from database (not JWT metadata which can be manipulated)
  const admin = getServiceClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single() as { data: { role: string } | null };

  if (profile?.role !== "superadmin") {
    return { error: "Access denied. Superadmin only.", supabase: null, user: null };
  }

  return { error: null, supabase, user };
}

// Get all sellers (profiles with role=seller)
export async function getAllSellers() {
  const { error } = await requireSuperadmin();
  if (error) return { error, sellers: [] };

  const admin = getServiceClient();

  const { data: sellers, error: dbError } = await admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (dbError) return { error: dbError.message, sellers: [] };

  // Get auth users for emails
  const { data: authData } = await admin.auth.admin.listUsers();
  const emailMap = new Map<string, string>();
  if (authData?.users) {
    for (const u of authData.users) {
      emailMap.set(u.id, u.email || "");
    }
  }

  // Get account stats per seller
  const { data: accounts } = await admin
    .from("accounts")
    .select("seller_id, price") as { data: { seller_id: string; price: number }[] | null };

  const statsMap: Record<string, { count: number; value: number }> = {};
  for (const acc of accounts || []) {
    if (!statsMap[acc.seller_id]) statsMap[acc.seller_id] = { count: 0, value: 0 };
    statsMap[acc.seller_id].count++;
    statsMap[acc.seller_id].value += acc.price;
  }

  const enriched = (sellers || []).map((s: { id: string; full_name: string; role: string; is_active: boolean; created_at: string }) => ({
    ...s,
    email: emailMap.get(s.id) || "",
    accounts_count: statsMap[s.id]?.count || 0,
    total_value: statsMap[s.id]?.value || 0,
  }));

  return { sellers: enriched };
}

// Get all accounts (with seller info)
export async function adminGetAllAccounts() {
  const { error } = await requireSuperadmin();
  if (error) return { error, accounts: [] };

  const admin = getServiceClient();

  const { data, error: dbError } = await admin
    .from("accounts")
    .select("*")
    .order("created_at", { ascending: false });

  if (dbError) return { error: dbError.message, accounts: [] };

  // Get seller names
  const sellerIds = [...new Set((data || []).map((a: { seller_id: string }) => a.seller_id))];
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name")
    .in("id", sellerIds) as { data: { id: string; full_name: string }[] | null };

  const nameMap = new Map<string, string>();
  for (const p of profiles || []) {
    nameMap.set(p.id, p.full_name);
  }

  const enriched = (data || []).map((a: { seller_id: string }) => ({
    ...a,
    seller_name: nameMap.get(a.seller_id) || "Unknown",
  }));

  return { accounts: enriched };
}

// Toggle seller active status
export async function toggleSellerActive(sellerId: string) {
  const { error } = await requireSuperadmin();
  if (error) return { error };

  const admin = getServiceClient();

  const { data: seller } = await admin
    .from("profiles")
    .select("is_active")
    .eq("id", sellerId)
    .single() as { data: { is_active: boolean } | null };

  if (!seller) return { error: "Seller not found" };

  const { error: updateError } = await (admin
    .from("profiles") as ReturnType<typeof admin.from>)
    .update({ is_active: !seller.is_active, updated_at: new Date().toISOString() })
    .eq("id", sellerId);

  if (updateError) return { error: updateError.message };

  return { success: true, is_active: !seller.is_active };
}

// Admin update any account
const ADMIN_ALLOWED_FIELDS = [
  "title", "description", "status", "verification_status", "price",
  "country", "developer_name", "playstore_url", "package_name",
  "account_type", "account_year", "account_age_months",
  "apps_published", "apps_live", "total_downloads", "monthly_revenue",
  "apps_suspended", "policy_strikes",
  "has_merchant_account", "has_ads_account", "has_firebase", "has_cloud_console",
];

export async function adminUpdateAccount(
  accountId: string,
  updates: Record<string, unknown>
) {
  const { error } = await requireSuperadmin();
  if (error) return { error };

  const admin = getServiceClient();

  // Only allow whitelisted fields
  const safeUpdates: Record<string, unknown> = {};
  for (const key of ADMIN_ALLOWED_FIELDS) {
    if (key in updates) safeUpdates[key] = updates[key];
  }
  safeUpdates.updated_at = new Date().toISOString();

  const { error: dbError } = await (admin
    .from("accounts") as ReturnType<typeof admin.from>)
    .update(safeUpdates)
    .eq("id", accountId);

  if (dbError) return { error: dbError.message };
  return { success: true };
}

// Admin delete any account
export async function adminDeleteAccount(accountId: string) {
  const { error } = await requireSuperadmin();
  if (error) return { error };

  const admin = getServiceClient();

  const { error: dbError } = await (admin
    .from("accounts") as ReturnType<typeof admin.from>)
    .delete()
    .eq("id", accountId);

  if (dbError) return { error: dbError.message };
  return { success: true };
}

// Admin approve account
export async function adminApproveAccount(accountId: string) {
  const { error } = await requireSuperadmin();
  if (error) return { error };

  const admin = getServiceClient();

  const { error: dbError } = await (admin
    .from("accounts") as ReturnType<typeof admin.from>)
    .update({
      verification_status: "verified",
      status: "available",
      updated_at: new Date().toISOString(),
    })
    .eq("id", accountId);

  if (dbError) return { error: dbError.message };
  return { success: true };
}
