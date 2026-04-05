"use server";

import { createClient } from "@/lib/supabase/server";

export async function getAllAccounts() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .in("status", ["available", "reserved"])
    .order("created_at", { ascending: false });

  if (error) {
    return { error: error.message, accounts: [] };
  }

  return { accounts: data || [] };
}

export async function getAccountById(id: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return { error: error.message, account: null };
  }

  return { account: data };
}

export async function getMyAccounts() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated", accounts: [] };
  }

  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return { error: error.message, accounts: [] };
  }

  return { accounts: data || [] };
}

export async function createAccount(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const price = parseInt(formData.get("price") as string);
  const country = formData.get("country") as string;
  const developer_name = (formData.get("developer_name") as string) || "";
  const playstore_url = (formData.get("playstore_url") as string) || "";
  const package_name = (formData.get("package_name") as string) || "";
  const account_type = formData.get("account_type") as string;
  const account_year = parseInt(formData.get("account_year") as string);
  const account_age_months = parseInt(formData.get("account_age_months") as string);
  const apps_published = parseInt(formData.get("apps_published") as string) || 0;
  const apps_live = parseInt(formData.get("apps_live") as string) || 0;
  const total_downloads = parseInt(formData.get("total_downloads") as string) || 0;
  const monthly_revenue = parseInt(formData.get("monthly_revenue") as string) || 0;
  const apps_suspended = parseInt(formData.get("apps_suspended") as string) || 0;
  const policy_strikes = parseInt(formData.get("policy_strikes") as string) || 0;
  const has_merchant_account = formData.get("has_merchant_account") === "true";
  const has_ads_account = formData.get("has_ads_account") === "true";
  const has_firebase = formData.get("has_firebase") === "true";
  const has_cloud_console = formData.get("has_cloud_console") === "true";

  let images: string[] = [];
  try {
    images = JSON.parse((formData.get("images") as string) || "[]");
  } catch {
    return { error: "Invalid images format" };
  }

  if (!title || !description || !country) {
    return { error: "Title, description, and country are required" };
  }

  if (!price || price <= 0 || price > 999999999) {
    return { error: "Price must be between 1 and 999,999,999" };
  }

  const { error } = await (supabase.from("accounts") as ReturnType<typeof supabase.from>).insert({
    title,
    description,
    price,
    country,
    developer_name,
    playstore_url,
    package_name,
    account_type: account_type || "Personal",
    account_year: account_year || new Date().getFullYear(),
    account_age_months: account_age_months || 0,
    total_apps: apps_published,
    apps_live: apps_live || 0,
    total_downloads,
    monthly_revenue,
    has_merchant_account,
    has_ads_account,
    has_firebase,
    has_cloud_console,
    apps_published,
    apps_suspended,
    policy_strikes,
    images,
    seller_id: user.id,
    status: "available",
    verification_status: "verified",
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function updateAccount(accountId: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  // Verify ownership
  const { data: existing } = await supabase
    .from("accounts")
    .select("seller_id")
    .eq("id", accountId)
    .single() as { data: { seller_id: string } | null };

  if (!existing || existing.seller_id !== user.id) {
    return { error: "Account not found or access denied" };
  }

  const updates: Record<string, unknown> = {};
  const fields = [
    "title",
    "description",
    "country",
    "developer_name",
    "playstore_url",
    "package_name",
    "account_type",
  ];
  for (const field of fields) {
    const val = formData.get(field);
    if (val !== null) updates[field] = val;
  }

  const numFields = [
    "price",
    "account_year",
    "account_age_months",
    "apps_published",
    "apps_live",
    "total_downloads",
    "monthly_revenue",
    "apps_suspended",
    "policy_strikes",
  ];
  for (const field of numFields) {
    const val = formData.get(field);
    if (val !== null) updates[field] = parseInt(val as string) || 0;
  }

  const boolFields = [
    "has_merchant_account",
    "has_ads_account",
    "has_firebase",
    "has_cloud_console",
  ];
  for (const field of boolFields) {
    const val = formData.get(field);
    if (val !== null) updates[field] = val === "true";
  }

  updates.updated_at = new Date().toISOString();

  const { error } = await (supabase
    .from("accounts") as ReturnType<typeof supabase.from>)
    .update(updates)
    .eq("id", accountId)
    .eq("seller_id", user.id);

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function deleteAccount(accountId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const { error } = await (supabase
    .from("accounts") as ReturnType<typeof supabase.from>)
    .delete()
    .eq("id", accountId)
    .eq("seller_id", user.id);

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}
