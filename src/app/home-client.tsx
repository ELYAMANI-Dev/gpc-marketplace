"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { formatPrice, getAccountWeight } from "@/lib/mock-data";
import type { PlayConsoleAccount } from "@/lib/types";

const FILTERS = {
  time: ["All", "Today", "Last 7 Days"],
  country: ["All", "United States", "United Kingdom", "India", "Vietnam", "Indonesia", "Nigeria"],
  type: ["All", "Personal", "Organization"],
  status: ["All", "Verified", "Live"],
};

export default function HomeClient({ accounts }: { accounts: PlayConsoleAccount[] }) {
  const [timeFilter, setTimeFilter] = useState("All");
  const [countryFilter, setCountryFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const filtered = useMemo(() => {
    return accounts.filter((a) => {
      if (a.status === "sold") return false;

      if (timeFilter === "Today") {
        const today = new Date().toISOString().slice(0, 10);
        if (!a.created_at.startsWith(today)) return false;
      } else if (timeFilter === "Last 7 Days") {
        const week = Date.now() - 7 * 86400000;
        if (new Date(a.created_at).getTime() < week) return false;
      }

      if (countryFilter !== "All" && a.country !== countryFilter) return false;
      if (typeFilter !== "All" && a.account_type !== typeFilter) return false;

      if (statusFilter === "Verified" && a.verification_status !== "verified") return false;
      if (statusFilter === "Live" && a.apps_live < 1) return false;

      return true;
    });
  }, [accounts, timeFilter, countryFilter, typeFilter, statusFilter]);

  return (
    <div className="min-h-screen">
      {/* Filter Bar */}
      <div className="sticky top-16 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap gap-2">
            {/* Time Filter */}
            <div className="flex items-center gap-1 rounded-lg bg-card px-1 py-0.5">
              {FILTERS.time.map((f) => (
                <button
                  key={f}
                  onClick={() => setTimeFilter(f)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    timeFilter === f
                      ? "bg-primary text-white"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Country Filter */}
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground outline-none focus:border-primary"
            >
              {FILTERS.country.map((c) => (
                <option key={c} value={c}>{c === "All" ? "All Countries" : c}</option>
              ))}
            </select>

            {/* Type Filter */}
            <div className="flex items-center gap-1 rounded-lg bg-card px-1 py-0.5">
              {FILTERS.type.map((f) => (
                <button
                  key={f}
                  onClick={() => setTypeFilter(f)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    typeFilter === f
                      ? "bg-primary text-white"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1 rounded-lg bg-card px-1 py-0.5">
              {FILTERS.status.map((f) => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === f
                      ? "bg-primary text-white"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Title + Count */}
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-2 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-foreground">
            All Accounts
            <span className="ml-2 text-sm font-normal text-muted">({filtered.length})</span>
          </h1>
        </div>
      </div>

      {/* Account Grid */}
      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 text-4xl">&#x1f50d;</div>
            <p className="text-lg font-medium text-foreground">No accounts found</p>
            <p className="mt-1 text-sm text-muted">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((account) => {
              const weight = getAccountWeight(account.account_age_months);
              const years = Math.floor(account.account_age_months / 12);

              return (
                <Link
                  key={account.id}
                  href={`/account/${account.id}`}
                  className="group relative overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5"
                >
                  {/* Screenshot placeholder */}
                  <div className="relative h-44 bg-gradient-to-br from-card to-background overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                          <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" />
                          </svg>
                        </div>
                        <p className="text-[10px] text-muted">Console Preview</p>
                      </div>
                    </div>

                    {/* Status badge */}
                    {account.status === "reserved" && (
                      <div className="absolute left-3 top-3 rounded-md bg-warning/90 px-2 py-0.5 text-[10px] font-bold text-white">
                        RESERVED
                      </div>
                    )}

                    {/* Verification badge */}
                    {account.verification_status === "verified" && (
                      <div className="absolute right-3 top-3 rounded-md bg-success/90 px-2 py-0.5 text-[10px] font-bold text-white">
                        VERIFIED
                      </div>
                    )}
                  </div>

                  {/* Card body */}
                  <div className="p-4">
                    {/* Tags row */}
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                        &#x26a1; {account.sys_code}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        &#x1f4cc; {account.ref_number}
                      </span>
                    </div>

                    {/* Quick info */}
                    <div className="mb-2 flex flex-wrap gap-1">
                      <span className="rounded-full bg-card-hover px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {account.account_year}
                      </span>
                      <span className="rounded-full bg-card-hover px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {account.country}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        account.account_type === "Organization"
                          ? "bg-primary/10 text-primary"
                          : "bg-accent/10 text-accent"
                      }`}>
                        {account.account_type}
                      </span>
                      <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
                        {account.apps_live} Live
                      </span>
                    </div>

                    {/* Description */}
                    <p className="mb-3 text-xs leading-relaxed text-muted line-clamp-2">
                      {years > 0 ? `${years}yr weight` : "Fresh"} &bull; {weight} &bull; {account.apps_live} live app{account.apps_live !== 1 ? "s" : ""}
                    </p>

                    {/* Price row */}
                    <div className="flex items-center justify-between border-t border-border pt-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold text-foreground">{formatPrice(account.price)}</span>
                        {account.original_price && (
                          <span className="text-xs text-muted line-through">{formatPrice(account.original_price)}</span>
                        )}
                      </div>
                      <span className="rounded-lg bg-primary/10 px-3 py-1 text-xs font-semibold text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                        View Details
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
