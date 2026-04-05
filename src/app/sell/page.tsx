"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/provider";
import { createAccount } from "@/lib/account-actions";
import { scrapePlayStore } from "@/lib/playstore-scraper";
import { uploadScreenshots } from "@/lib/upload-actions";
import Link from "next/link";

export default function SellPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    price: "",
    country: "",
    developer_name: "",
    playstore_url: "",
    package_name: "",
    account_type: "Personal" as string,
    account_year: new Date().getFullYear().toString(),
    account_age_months: "",
    total_apps: "",
    total_downloads: "",
    monthly_revenue: "",
    has_merchant_account: false,
    has_ads_account: false,
    has_firebase: false,
    has_cloud_console: false,
    apps_published: "",
    apps_live: "",
    apps_suspended: "",
    policy_strikes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [scrapeInput, setScrapeInput] = useState("");
  const [scrapeError, setScrapeError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [screenshots, setScreenshots] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (authLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-foreground">Seller Login Required</h2>
        <p className="text-sm text-muted text-center max-w-md">
          You need to be logged in as a seller to list accounts for sale.
        </p>
        <div className="flex gap-3">
          <Link href="/login" className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-hover">
            Sign In
          </Link>
          <Link href="/register" className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-foreground hover:bg-card-hover">
            Become a Seller
          </Link>
        </div>
      </div>
    );
  }

  const addFiles = (files: FileList | File[]) => {
    const newFiles = Array.from(files).filter(
      (f) => ["image/png", "image/jpeg", "image/webp"].includes(f.type) && f.size <= 5 * 1024 * 1024
    );
    const combined = [...screenshots, ...newFiles].slice(0, 10);
    setScreenshots(combined);
    setPreviewUrls(combined.map((f) => URL.createObjectURL(f)));
  };

  const removeScreenshot = (index: number) => {
    setScreenshots((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleScrape = async () => {
    setScrapeError("");
    setScraping(true);
    try {
      const data = await scrapePlayStore(scrapeInput);
      if (data.error) {
        setScrapeError(data.error);
      } else {
        setFormData((prev) => ({
          ...prev,
          developer_name: data.developer_name || prev.developer_name,
          package_name: data.package_name || prev.package_name,
          playstore_url: data.playstore_url || prev.playstore_url,
          total_downloads: data.total_downloads || prev.total_downloads,
        }));
      }
    } catch {
      setScrapeError("Failed to fetch Play Store data");
    } finally {
      setScraping(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      // Upload screenshots first
      let imageUrls: string[] = [];
      if (screenshots.length > 0) {
        const uploadFd = new FormData();
        for (const file of screenshots) {
          uploadFd.append("screenshots", file);
        }
        const uploadResult = await uploadScreenshots(uploadFd);
        if (uploadResult.error) {
          setError(uploadResult.error);
          setSubmitting(false);
          return;
        }
        imageUrls = uploadResult.urls;
      }

      const fd = new FormData();
      fd.set("title", formData.title);
      fd.set("description", formData.description);
      fd.set("price", formData.price);
      fd.set("country", formData.country);
      fd.set("developer_name", formData.developer_name);
      fd.set("playstore_url", formData.playstore_url);
      fd.set("package_name", formData.package_name);
      fd.set("account_type", formData.account_type);
      fd.set("account_year", formData.account_year);
      fd.set("account_age_months", formData.account_age_months);
      fd.set("apps_published", formData.apps_published);
      fd.set("apps_live", formData.apps_live || formData.apps_published);
      fd.set("total_downloads", formData.total_downloads);
      fd.set("monthly_revenue", formData.monthly_revenue);
      fd.set("apps_suspended", formData.apps_suspended);
      fd.set("policy_strikes", formData.policy_strikes);
      fd.set("has_merchant_account", String(formData.has_merchant_account));
      fd.set("has_ads_account", String(formData.has_ads_account));
      fd.set("has_firebase", String(formData.has_firebase));
      fd.set("has_cloud_console", String(formData.has_cloud_console));
      fd.set("images", JSON.stringify(imageUrls));

      const result = await createAccount(fd);

      if (result.error) {
        setError(result.error);
      } else {
        router.push("/");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-foreground">Sell Your Account</h1>
        <p className="mt-2 text-muted">
          List your Google Play Console account on the marketplace
        </p>
      </div>

      {success ? (
        <div className="rounded-xl border border-success/30 bg-success/5 p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
            <svg className="h-8 w-8 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-foreground">Listing Submitted!</h2>
          <p className="mt-2 text-sm text-muted">Your account listing is pending review. You&apos;ll be notified once it&apos;s approved.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/dashboard" className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-hover">
              My Dashboard
            </Link>
            <button onClick={() => { setSuccess(false); setScreenshots([]); setPreviewUrls([]); setFormData({ title: "", description: "", price: "", country: "", developer_name: "", playstore_url: "", package_name: "", account_type: "Personal", account_year: new Date().getFullYear().toString(), account_age_months: "", total_apps: "", total_downloads: "", monthly_revenue: "", has_merchant_account: false, has_ads_account: false, has_firebase: false, has_cloud_console: false, apps_published: "", apps_live: "", apps_suspended: "", policy_strikes: "" }); }} className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-foreground hover:bg-card-hover">
              List Another
            </button>
          </div>
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}
        {/* Play Store Lookup - Step 1 */}
        <div className="rounded-xl border border-accent/30 bg-accent/5 p-6">
          <h2 className="mb-1 text-lg font-semibold text-foreground flex items-center gap-2">
            <svg className="h-5 w-5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            Step 1 — Find Your Account
          </h2>
          <p className="mb-4 text-xs text-muted">Enter your developer name, package name (com.example.app), or Play Store URL to auto-fill account details</p>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Developer Name
                </label>
                <input
                  type="text"
                  value={formData.developer_name}
                  onChange={(e) => updateField("developer_name", e.target.value)}
                  placeholder="e.g., John Smith Dev"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Package Name
                </label>
                <input
                  type="text"
                  value={formData.package_name}
                  onChange={(e) => updateField("package_name", e.target.value)}
                  placeholder="com.example.myapp"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-accent"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Play Store URL <span className="text-xs text-muted font-normal">(optional)</span>
              </label>
              <input
                type="url"
                value={formData.playstore_url}
                onChange={(e) => updateField("playstore_url", e.target.value)}
                placeholder="https://play.google.com/store/apps/developer?id=..."
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-accent"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const input = formData.playstore_url || formData.package_name || formData.developer_name;
                if (input) {
                  setScrapeInput(input);
                  setScrapeError("");
                  setScraping(true);
                  scrapePlayStore(input).then((data) => {
                    if (data.error) {
                      setScrapeError(data.error);
                    } else {
                      // Map country names from Play Store to our country list
                      const countryMap: Record<string, string> = {
                        "US": "United States", "USA": "United States", "United States": "United States",
                        "UK": "United Kingdom", "United Kingdom": "United Kingdom", "GB": "United Kingdom",
                        "India": "India", "IN": "India",
                        "Germany": "Germany", "DE": "Germany",
                        "Canada": "Canada", "CA": "Canada",
                        "Brazil": "Brazil", "BR": "Brazil",
                        "Japan": "Japan", "JP": "Japan",
                        "France": "France", "FR": "France",
                        "Vietnam": "Vietnam", "VN": "Vietnam",
                        "Indonesia": "Indonesia", "ID": "Indonesia",
                        "Nigeria": "Nigeria", "NG": "Nigeria",
                      };
                      const mappedCountry = data.developer_country ? (countryMap[data.developer_country] || "Other") : "";

                      // Parse downloads string to number
                      const dlNum = data.total_downloads ? data.total_downloads.replace(/[^0-9]/g, "") : "";

                      // Auto-generate title if empty
                      const autoTitle = data.developer_name
                        ? `${data.developer_name} - ${data.apps_count || 1} App${(data.apps_count || 1) > 1 ? "s" : ""} - ${mappedCountry || "Account"}`
                        : "";

                      setFormData((prev) => ({
                        ...prev,
                        developer_name: data.developer_name || prev.developer_name,
                        package_name: data.package_name || prev.package_name,
                        playstore_url: data.playstore_url || prev.playstore_url,
                        title: prev.title || autoTitle,
                        description: prev.description || data.description || "",
                        country: prev.country || mappedCountry,
                        total_downloads: dlNum || prev.total_downloads,
                        apps_published: data.apps_count ? String(data.apps_count) : prev.apps_published,
                        apps_live: data.apps_count ? String(data.apps_count) : prev.apps_live,
                      }));
                    }
                    setScraping(false);
                  }).catch(() => {
                    setScrapeError("Failed to fetch Play Store data");
                    setScraping(false);
                  });
                } else {
                  setScrapeError("Enter a developer name, package name, or Play Store URL first");
                }
              }}
              disabled={scraping || (!formData.developer_name.trim() && !formData.package_name.trim() && !formData.playstore_url.trim())}
              className="w-full rounded-lg bg-accent py-2.5 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {scraping ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Fetching from Play Store...
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Fetch Data &amp; Auto-Fill Step 2
                </>
              )}
            </button>
            {scrapeError && (
              <p className="text-xs text-danger">{scrapeError}</p>
            )}
          </div>
        </div>

        {/* Basic Info - Step 2 */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Step 2 — Listing Details</h2>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Listing Title
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder="e.g., Premium US Developer Account - 4 Years Old"
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Describe your account in detail..."
                rows={4}
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary resize-none"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Account Type
                </label>
                <select
                  value={formData.account_type}
                  onChange={(e) => updateField("account_type", e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  required
                >
                  <option value="Personal">Personal</option>
                  <option value="Organization">Organization</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Account Year
                </label>
                <input
                  type="number"
                  value={formData.account_year}
                  onChange={(e) => updateField("account_year", e.target.value)}
                  placeholder="2024"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="2012"
                  max={new Date().getFullYear()}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Price (USD)
                </label>
                <input
                  type="number"
                  value={formData.price}
                  onChange={(e) => updateField("price", e.target.value)}
                  placeholder="2500"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="1"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Country
                </label>
                <select
                  value={formData.country}
                  onChange={(e) => updateField("country", e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                  required
                >
                  <option value="">Select country</option>
                  {["United States", "Germany", "India", "United Kingdom", "Canada", "Brazil", "Japan", "France", "Vietnam", "Indonesia", "Nigeria", "Other"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Account Details - Step 3 */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Step 3 — Account Details</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Account Age (months)
                </label>
                <input
                  type="number"
                  value={formData.account_age_months}
                  onChange={(e) => updateField("account_age_months", e.target.value)}
                  placeholder="24"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Apps Published
                </label>
                <input
                  type="number"
                  value={formData.apps_published}
                  onChange={(e) => updateField("apps_published", e.target.value)}
                  placeholder="10"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Apps Live
                </label>
                <input
                  type="number"
                  value={formData.apps_live}
                  onChange={(e) => updateField("apps_live", e.target.value)}
                  placeholder="5"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Apps Suspended
                </label>
                <input
                  type="number"
                  value={formData.apps_suspended}
                  onChange={(e) => updateField("apps_suspended", e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Total Downloads
                </label>
                <input
                  type="number"
                  value={formData.total_downloads}
                  onChange={(e) => updateField("total_downloads", e.target.value)}
                  placeholder="500000"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Monthly Revenue ($)
                </label>
                <input
                  type="number"
                  value={formData.monthly_revenue}
                  onChange={(e) => updateField("monthly_revenue", e.target.value)}
                  placeholder="2000"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">
                  Policy Strikes
                </label>
                <input
                  type="number"
                  value={formData.policy_strikes}
                  onChange={(e) => updateField("policy_strikes", e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  required
                  min="0"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Screenshots - Step 4 */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="mb-1 text-lg font-semibold text-foreground flex items-center gap-2">
            <svg className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Step 4 — Screenshots
          </h2>
          <p className="mb-4 text-xs text-muted">Upload screenshots of your Google Play Console (dashboard, apps list, earnings, etc.). Max 10 images, 5 MB each.</p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
          />

          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files) addFiles(e.dataTransfer.files); }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-lg border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
              dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-card-hover"
            } ${screenshots.length >= 10 ? "opacity-50 pointer-events-none" : ""}`}
          >
            <svg className="mx-auto h-10 w-10 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.338-2.32 3 3 0 013.438 3.42A3.75 3.75 0 0118 19.5H6.75z" />
            </svg>
            <p className="mt-2 text-sm font-medium text-foreground">
              {screenshots.length >= 10 ? "Maximum 10 screenshots reached" : "Drop screenshots here or click to browse"}
            </p>
            <p className="mt-1 text-xs text-muted">PNG, JPEG, or WebP — up to 5 MB each</p>
          </div>

          {previewUrls.length > 0 && (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {previewUrls.map((url, i) => (
                <div key={i} className="group relative rounded-lg overflow-hidden border border-border bg-background">
                  <img src={url} alt={`Screenshot ${i + 1}`} className="w-full h-28 object-cover" />
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); removeScreenshot(i); }}
                    className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-danger text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ✕
                  </button>
                  <p className="px-2 py-1 text-xs text-muted truncate">{screenshots[i]?.name}</p>
                </div>
              ))}
            </div>
          )}

          <p className="mt-2 text-xs text-muted">{screenshots.length}/10 screenshots added</p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? "Submitting..." : "Submit Listing for Review"}
        </button>
        <p className="text-center text-xs text-muted">
          Your listing will be reviewed by our team before going live. This usually takes 24-48 hours.
        </p>
      </form>
      )}
    </div>
  );
}
