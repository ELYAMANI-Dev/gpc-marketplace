export interface PlayConsoleAccount {
  id: string;
  sys_code: string;
  ref_number: string;
  title: string;
  description: string;
  price: number;
  original_price?: number;
  status: "available" | "sold" | "reserved" | "pending_review";
  // Account details
  developer_name: string;
  playstore_url: string;
  package_name: string;
  account_type: "Personal" | "Organization";
  account_year: number;
  account_age_months: number;
  total_apps: number;
  total_downloads: number;
  monthly_revenue: number;
  country: string;
  verification_status: "verified" | "unverified" | "pending";
  // Features
  has_merchant_account: boolean;
  has_ads_account: boolean;
  has_firebase: boolean;
  has_cloud_console: boolean;
  apps_published: number;
  apps_live: number;
  apps_suspended: number;
  policy_strikes: number;
  // Metadata
  images: string[];
  created_at: string;
  updated_at: string;
  seller_id: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string;
  role: "seller" | "superadmin";
  is_active: boolean;
  created_at: string;
}

export interface CartItem {
  account: PlayConsoleAccount;
  added_at: string;
}

export interface Order {
  id: string;
  buyer_id: string;
  account_id: string;
  status: "pending" | "completed" | "cancelled" | "disputed";
  total: number;
  created_at: string;
}

export type SortOption = "price_asc" | "price_desc" | "newest" | "revenue" | "downloads";

export interface Filters {
  search: string;
  min_price?: number;
  max_price?: number;
  country?: string;
  has_merchant?: boolean;
  has_ads?: boolean;
  min_apps?: number;
  min_downloads?: number;
  verification?: string;
  sort: SortOption;
}
