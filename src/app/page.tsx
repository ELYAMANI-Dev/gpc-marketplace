import { mockAccounts } from "@/lib/mock-data";
import { getAllAccounts } from "@/lib/account-actions";
import type { PlayConsoleAccount } from "@/lib/types";
import HomeClient from "./home-client";

export const revalidate = 30; // Revalidate homepage every 30 seconds
export const dynamic = "force-dynamic"; // Requires runtime env vars

export default async function Home() {
  const res = await getAllAccounts();

  // Enrich DB accounts with defaults for fields that may not exist
  const dbAccounts: PlayConsoleAccount[] = (res.accounts as PlayConsoleAccount[]).map((a, i) => ({
    ...a,
    sys_code: a.sys_code || `SYS-${a.id?.slice(0, 4).toUpperCase() || i}`,
    ref_number: a.ref_number || `No-${new Date(a.created_at).toISOString().slice(0, 10).replace(/-/g, "")}-${i + 1}`,
    account_age_months: a.account_age_months || 0,
    account_type: a.account_type || "Personal",
    apps_live: a.apps_live || 0,
    apps_published: a.apps_published || 0,
    original_price: a.original_price || undefined,
    images: a.images || [],
  }));

  // Merge DB accounts (real) with mock accounts only in dev
  const showMock = process.env.SHOW_MOCK_DATA === "true";
  const dbIds = new Set(dbAccounts.map((a) => a.id));
  const mocks = showMock ? mockAccounts.filter((a) => !dbIds.has(a.id)) : [];
  const allAccounts = [...dbAccounts, ...mocks];

  return <HomeClient accounts={allAccounts} />;
}
