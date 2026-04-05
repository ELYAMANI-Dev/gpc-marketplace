"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth/provider";
import { formatPrice, formatNumber } from "@/lib/mock-data";
import { scrapePlayStore } from "@/lib/playstore-scraper";
import { PlayConsoleAccount } from "@/lib/types";
import {
  getAllSellers,
  adminGetAllAccounts,
  toggleSellerActive,
  adminUpdateAccount,
  adminDeleteAccount,
  adminApproveAccount,
} from "@/lib/admin-actions";

type Seller = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
  accounts_count: number;
  total_value: number;
};

type AdminAccount = PlayConsoleAccount & { seller_name?: string };

type Tab = "sellers" | "accounts" | "settings";

export default function SuperAdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>("sellers");
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [editAccount, setEditAccount] = useState<AdminAccount | null>(null);
  const [adminScrapeInput, setAdminScrapeInput] = useState("");
  const [adminScraping, setAdminScraping] = useState(false);
  const [adminScrapeError, setAdminScrapeError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [sellersRes, accountsRes] = await Promise.all([
      getAllSellers(),
      adminGetAllAccounts(),
    ]);
    if (sellersRes.sellers) setSellers(sellersRes.sellers as Seller[]);
    if (accountsRes.accounts) setAccounts(accountsRes.accounts as AdminAccount[]);
    setLoading(false);
  };

  const handleToggleSeller = async (sellerId: string) => {
    const res = await toggleSellerActive(sellerId);
    if (res.success) {
      setSellers((prev) =>
        prev.map((s) => (s.id === sellerId ? { ...s, is_active: res.is_active! } : s))
      );
    }
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (!confirm("Are you sure you want to delete this account?")) return;
    const res = await adminDeleteAccount(accountId);
    if (res.success) {
      setAccounts((prev) => prev.filter((a) => a.id !== accountId));
    }
  };

  const handleApproveAccount = async (accountId: string) => {
    const res = await adminApproveAccount(accountId);
    if (res.success) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === accountId ? { ...a, verification_status: "verified" as const, status: "available" as const } : a
        )
      );
    }
  };

  const handleSaveAccount = async () => {
    if (!editAccount) return;
    setSaving(true);
    const res = await adminUpdateAccount(editAccount.id, {
      title: editAccount.title,
      price: editAccount.price,
      country: editAccount.country,
      developer_name: editAccount.developer_name,
      package_name: editAccount.package_name,
      playstore_url: editAccount.playstore_url,
      total_downloads: editAccount.total_downloads,
      monthly_revenue: editAccount.monthly_revenue,
      apps_published: editAccount.apps_published,
      apps_suspended: editAccount.apps_suspended,
      apps_live: editAccount.apps_live,
      policy_strikes: editAccount.policy_strikes,
      status: editAccount.status,
      verification_status: editAccount.verification_status,
    });
    setSaving(false);
    if (res.success) {
      setAccounts((prev) => prev.map((a) => (a.id === editAccount.id ? { ...editAccount } : a)));
      setEditAccount(null);
    }
  };

  const handleAdminScrape = async () => {
    if (!editAccount) return;
    setAdminScrapeError("");
    setAdminScraping(true);
    try {
      const data = await scrapePlayStore(adminScrapeInput);
      if (data.error) {
        setAdminScrapeError(data.error);
      } else {
        setEditAccount((prev) =>
          prev
            ? {
                ...prev,
                developer_name: data.developer_name || prev.developer_name,
                package_name: data.package_name || prev.package_name,
                playstore_url: data.playstore_url || prev.playstore_url,
                total_downloads: parseInt(data.total_downloads.replace(/[^0-9]/g, "")) || prev.total_downloads,
                apps_published: data.apps_count || prev.apps_published,
                apps_live: data.apps_count || prev.apps_live,
              }
            : prev
        );
      }
    } catch {
      setAdminScrapeError("Failed to fetch Play Store data");
    } finally {
      setAdminScraping(false);
    }
  };

  const totalSellers = sellers.length;
  const activeSellers = sellers.filter((s) => s.is_active).length;
  const totalAccounts = accounts.length;
  const totalValue = accounts.reduce((sum, a) => sum + (a.price || 0), 0);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger/10">
            <svg className="h-5 w-5 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Super Admin Panel</h1>
            <p className="text-sm text-muted">Manage sellers, permissions, and platform settings</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Total Sellers</p>
          <p className="mt-1 text-2xl font-bold text-primary">{totalSellers}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Active Sellers</p>
          <p className="mt-1 text-2xl font-bold text-success">{activeSellers}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Total Accounts</p>
          <p className="mt-1 text-2xl font-bold text-accent">{totalAccounts}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Platform Value</p>
          <p className="mt-1 text-2xl font-bold text-warning">{formatPrice(totalValue)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 border-b border-border">
        {([
          { key: "sellers", label: "Sellers" },
          { key: "accounts", label: "All Accounts" },
          { key: "settings", label: "Settings" },
        ] as const).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sellers Tab */}
      {activeTab === "sellers" && (
        <div className="space-y-3">
          {sellers.map((seller) => (
            <div key={seller.id} className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${
                    seller.is_active ? "bg-primary/20 text-primary" : "bg-muted/20 text-muted"
                  }`}>
                    {seller.full_name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground">{seller.full_name}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        seller.is_active
                          ? "bg-success/20 text-success"
                          : "bg-danger/20 text-danger"
                      }`}>
                        {seller.is_active ? "Active" : "Suspended"}
                      </span>
                    </div>
                    <p className="text-sm text-muted">{seller.email}</p>
                    <div className="mt-1 flex gap-4 text-xs text-muted">
                      <span>{seller.accounts_count} accounts</span>
                      <span>•</span>
                      <span>Value: {formatPrice(seller.total_value)}</span>
                      <span>•</span>
                      <span>Joined: {new Date(seller.created_at).toLocaleDateString()}</span>
                      <span>•</span>
                      <span className="text-primary">{seller.role}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleSeller(seller.id)}
                    className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                      seller.is_active
                        ? "bg-danger/10 text-danger hover:bg-danger/20"
                        : "bg-success/10 text-success hover:bg-success/20"
                    }`}
                  >
                    {seller.is_active ? "Suspend" : "Activate"}
                  </button>
                  <button className="rounded-lg bg-primary/10 px-4 py-2 text-xs font-medium text-primary hover:bg-primary/20">
                    View Accounts
                  </button>
                  <button className="rounded-lg bg-card-hover px-4 py-2 text-xs font-medium text-foreground hover:bg-border">
                    Edit
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* All Accounts Tab */}
      {activeTab === "accounts" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-background">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Account</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Developer</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Seller</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Country</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Price</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Verified</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted">Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => {
                  return (
                    <tr key={account.id} className="border-b border-border last:border-0 hover:bg-card-hover">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-foreground truncate max-w-[180px]">{account.title}</p>
                        <p className="text-xs text-muted">{account.total_apps || account.apps_published || 0} apps • {formatNumber(account.total_downloads)} DL</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-foreground truncate max-w-[140px]">{account.developer_name || "—"}</p>
                        {account.package_name && (
                          <p className="text-[10px] text-muted truncate max-w-[140px]">{account.package_name}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{account.seller_name || "Unknown"}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{account.country}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-foreground">{formatPrice(account.price)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                          account.status === "available" ? "bg-success/20 text-success"
                          : account.status === "reserved" ? "bg-warning/20 text-warning"
                          : "bg-muted/20 text-muted"
                        }`}>
                          {account.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                          account.verification_status === "verified" ? "bg-success/20 text-success"
                          : account.verification_status === "pending" ? "bg-warning/20 text-warning"
                          : "bg-danger/20 text-danger"
                        }`}>
                          {account.verification_status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button
                            onClick={() => { setEditAccount({...account}); setAdminScrapeInput(""); setAdminScrapeError(""); }}
                            className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                          >
                            Edit
                          </button>
                          {account.verification_status === "pending" && (
                            <button
                              onClick={() => handleApproveAccount(account.id)}
                              className="rounded-md bg-success/10 px-2 py-1 text-xs font-medium text-success hover:bg-success/20"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteAccount(account.id)}
                            className="rounded-md bg-danger/10 px-2 py-1 text-xs font-medium text-danger hover:bg-danger/20"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === "settings" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 text-lg font-semibold text-foreground">Platform Settings</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-background p-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Auto-approve verified sellers</p>
                  <p className="text-xs text-muted">New listings from verified sellers go live immediately</p>
                </div>
                <button className="relative h-6 w-11 rounded-full bg-primary transition-colors">
                  <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform translate-x-5" />
                </button>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-background p-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Require manual account verification</p>
                  <p className="text-xs text-muted">All new listings must be reviewed by admin before going public</p>
                </div>
                <button className="relative h-6 w-11 rounded-full bg-primary transition-colors">
                  <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform translate-x-5" />
                </button>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-background p-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Seller registration</p>
                  <p className="text-xs text-muted">Allow new sellers to register on the platform</p>
                </div>
                <button className="relative h-6 w-11 rounded-full bg-primary transition-colors">
                  <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform translate-x-5" />
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-danger/30 bg-danger/5 p-6">
            <h3 className="mb-2 text-lg font-semibold text-danger">Danger Zone</h3>
            <p className="mb-4 text-sm text-muted">Irreversible actions that affect the entire platform</p>
            <div className="flex gap-2">
              <button className="rounded-lg border border-danger/30 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/10">
                Suspend All Sellers
              </button>
              <button className="rounded-lg border border-danger/30 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/10">
                Maintenance Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Account Modal */}
      {editAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 overflow-y-auto py-8">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-foreground">Edit Account (Admin)</h3>
              <button onClick={() => setEditAccount(null)} className="text-muted hover:text-foreground text-xl">&times;</button>
            </div>
            <div className="space-y-4">
              {/* Play Store Auto-Fill */}
              <div className="rounded-lg border border-accent/30 bg-accent/5 p-3">
                <p className="mb-2 text-xs font-medium text-accent">Auto-Fill from Play Store</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={adminScrapeInput}
                    onChange={(e) => setAdminScrapeInput(e.target.value)}
                    placeholder="Developer name, app name, or package name"
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder-muted outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleAdminScrape}
                    disabled={adminScraping || !adminScrapeInput.trim()}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50 whitespace-nowrap"
                  >
                    {adminScraping ? "Fetching..." : "Fetch"}
                  </button>
                </div>
                {adminScrapeError && <p className="mt-1 text-xs text-danger">{adminScrapeError}</p>}
              </div>

              {/* Developer fields */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Developer Name</label>
                  <input value={editAccount.developer_name || ""}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, developer_name: e.target.value } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Package Name</label>
                  <input value={editAccount.package_name || ""}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, package_name: e.target.value } : prev)}
                    placeholder="com.example.app"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Play Store URL</label>
                  <input value={editAccount.playstore_url || ""}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, playstore_url: e.target.value } : prev)}
                    placeholder="https://play.google.com/..."
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>

              {/* Account Info */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Title</label>
                  <input value={editAccount.title}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, title: e.target.value } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Price (USD)</label>
                  <input type="number" value={editAccount.price}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, price: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Country</label>
                  <input value={editAccount.country}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, country: e.target.value } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Downloads</label>
                  <input type="number" value={editAccount.total_downloads}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, total_downloads: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Revenue/mo</label>
                  <input type="number" value={editAccount.monthly_revenue}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, monthly_revenue: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Apps Published</label>
                  <input type="number" value={editAccount.apps_published}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, apps_published: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Suspended</label>
                  <input type="number" value={editAccount.apps_suspended}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, apps_suspended: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Policy Strikes</label>
                  <input type="number" value={editAccount.policy_strikes}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, policy_strikes: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Status</label>
                  <select value={editAccount.status}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, status: e.target.value as PlayConsoleAccount["status"] } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary">
                    <option value="available">Available</option>
                    <option value="reserved">Reserved</option>
                    <option value="sold">Sold</option>
                    <option value="pending_review">Pending Review</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Verification</label>
                  <select value={editAccount.verification_status}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, verification_status: e.target.value as PlayConsoleAccount["verification_status"] } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary">
                    <option value="verified">Verified</option>
                    <option value="pending">Pending</option>
                    <option value="unverified">Unverified</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button onClick={() => setEditAccount(null)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-card-hover">
                  Cancel
                </button>
                <button onClick={handleSaveAccount} disabled={saving}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50">
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
