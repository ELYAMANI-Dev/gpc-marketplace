"use client";

import { useState } from "react";
import { Filters, SortOption } from "@/lib/types";

interface SearchFiltersProps {
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  totalResults: number;
}

export function SearchFilters({
  filters,
  onFiltersChange,
  totalResults,
}: SearchFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const countries = [
    "All Countries",
    "United States",
    "Germany",
    "India",
    "United Kingdom",
    "Canada",
    "Brazil",
    "Japan",
    "France",
  ];

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: "newest", label: "Newest First" },
    { value: "price_asc", label: "Price: Low to High" },
    { value: "price_desc", label: "Price: High to Low" },
    { value: "revenue", label: "Highest Revenue" },
    { value: "downloads", label: "Most Downloads" },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      {/* Search & Sort row */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <svg
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            placeholder="Search accounts..."
            value={filters.search}
            onChange={(e) =>
              onFiltersChange({ ...filters, search: e.target.value })
            }
            className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder-muted outline-none transition-colors focus:border-primary"
          />
        </div>
        <select
          value={filters.sort}
          onChange={(e) =>
            onFiltersChange({
              ...filters,
              sort: e.target.value as SortOption,
            })
          }
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary"
        >
          {sortOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
            showAdvanced
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted hover:border-primary/50 hover:text-foreground"
          }`}
        >
          Filters
        </button>
      </div>

      {/* Advanced filters */}
      {showAdvanced && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Country */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Country
            </label>
            <select
              value={filters.country || ""}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  country: e.target.value || undefined,
                })
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            >
              {countries.map((c) => (
                <option key={c} value={c === "All Countries" ? "" : c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Price range */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Price Range
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Min"
                value={filters.min_price || ""}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    min_price: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
              <input
                type="number"
                placeholder="Max"
                value={filters.max_price || ""}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    max_price: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Checkboxes */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Features
            </label>
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={filters.has_merchant || false}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      has_merchant: e.target.checked || undefined,
                    })
                  }
                  className="rounded border-border accent-primary"
                />
                Merchant Account
              </label>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={filters.has_ads || false}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      has_ads: e.target.checked || undefined,
                    })
                  }
                  className="rounded border-border accent-primary"
                />
                AdMob Account
              </label>
            </div>
          </div>

          {/* Verification */}
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Verification
            </label>
            <select
              value={filters.verification || ""}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  verification: e.target.value || undefined,
                })
              }
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            >
              <option value="">All</option>
              <option value="verified">Verified Only</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
        </div>
      )}

      {/* Results count */}
      <div className="mt-3 text-xs text-muted">
        {totalResults} account{totalResults !== 1 ? "s" : ""} found
      </div>
    </div>
  );
}
