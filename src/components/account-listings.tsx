"use client";

import { useState, useMemo } from "react";
import { AccountCard } from "@/components/account-card";
import { SearchFilters } from "@/components/search-filters";
import { mockAccounts } from "@/lib/mock-data";
import { Filters } from "@/lib/types";

export function AccountListings() {
  const [filters, setFilters] = useState<Filters>({
    search: "",
    sort: "newest",
  });

  const filteredAccounts = useMemo(() => {
    let results = [...mockAccounts];

    // Search
    if (filters.search) {
      const query = filters.search.toLowerCase();
      results = results.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.description.toLowerCase().includes(query) ||
          a.country.toLowerCase().includes(query)
      );
    }

    // Country
    if (filters.country) {
      results = results.filter((a) => a.country === filters.country);
    }

    // Price range
    if (filters.min_price) {
      results = results.filter((a) => a.price >= filters.min_price!);
    }
    if (filters.max_price) {
      results = results.filter((a) => a.price <= filters.max_price!);
    }

    // Features
    if (filters.has_merchant) {
      results = results.filter((a) => a.has_merchant_account);
    }
    if (filters.has_ads) {
      results = results.filter((a) => a.has_ads_account);
    }

    // Verification
    if (filters.verification) {
      results = results.filter(
        (a) => a.verification_status === filters.verification
      );
    }

    // Sort
    switch (filters.sort) {
      case "price_asc":
        results.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        results.sort((a, b) => b.price - a.price);
        break;
      case "revenue":
        results.sort((a, b) => b.monthly_revenue - a.monthly_revenue);
        break;
      case "downloads":
        results.sort((a, b) => b.total_downloads - a.total_downloads);
        break;
      case "newest":
      default:
        results.sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
        );
    }

    return results;
  }, [filters]);

  return (
    <div>
      <SearchFilters
        filters={filters}
        onFiltersChange={setFilters}
        totalResults={filteredAccounts.length}
      />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredAccounts.map((account) => (
          <AccountCard key={account.id} account={account} />
        ))}
      </div>
      {filteredAccounts.length === 0 && (
        <div className="mt-12 text-center">
          <p className="text-lg font-medium text-muted">No accounts found</p>
          <p className="mt-1 text-sm text-muted">
            Try adjusting your filters or search query
          </p>
        </div>
      )}
    </div>
  );
}
