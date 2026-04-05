import Link from "next/link";
import { PlayConsoleAccount } from "@/lib/types";
import { formatNumber, formatPrice, formatAge } from "@/lib/mock-data";

interface AccountCardProps {
  account: PlayConsoleAccount;
}

export function AccountCard({ account }: AccountCardProps) {
  const discount = account.original_price
    ? Math.round(
        ((account.original_price - account.price) / account.original_price) *
          100
      )
    : null;

  return (
    <Link href={`/account/${account.id}`}>
      <div className="group relative overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:border-primary/50 hover:bg-card-hover hover:shadow-lg hover:shadow-primary/5">
        {/* Status & Discount badges */}
        <div className="absolute right-3 top-3 z-10 flex gap-2">
          {discount && (
            <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">
              -{discount}%
            </span>
          )}
          {account.status === "reserved" && (
            <span className="rounded-full bg-warning px-2 py-0.5 text-xs font-bold text-black">
              Reserved
            </span>
          )}
          {account.verification_status === "verified" && (
            <span className="rounded-full bg-success/20 px-2 py-0.5 text-xs font-medium text-success">
              Verified
            </span>
          )}
        </div>

        <div className="p-5">
          {/* Country flag & age */}
          <div className="mb-3 flex items-center gap-2 text-xs text-muted">
            <span className="rounded bg-card-hover px-2 py-0.5 font-medium">
              {account.country}
            </span>
            <span>•</span>
            <span>{formatAge(account.account_age_months)} old</span>
          </div>

          {/* Title */}
          <h3 className="mb-2 text-base font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2">
            {account.title}
          </h3>

          {/* Stats grid */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-background p-2.5">
              <p className="text-xs text-muted">Apps</p>
              <p className="text-sm font-semibold text-foreground">
                {account.total_apps}
              </p>
            </div>
            <div className="rounded-lg bg-background p-2.5">
              <p className="text-xs text-muted">Downloads</p>
              <p className="text-sm font-semibold text-foreground">
                {formatNumber(account.total_downloads)}
              </p>
            </div>
            <div className="rounded-lg bg-background p-2.5">
              <p className="text-xs text-muted">Revenue/mo</p>
              <p className="text-sm font-semibold text-success">
                {formatPrice(account.monthly_revenue)}
              </p>
            </div>
            <div className="rounded-lg bg-background p-2.5">
              <p className="text-xs text-muted">Strikes</p>
              <p
                className={`text-sm font-semibold ${
                  account.policy_strikes > 0 ? "text-danger" : "text-success"
                }`}
              >
                {account.policy_strikes}
              </p>
            </div>
          </div>

          {/* Features */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            {account.has_merchant_account && (
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Merchant
              </span>
            )}
            {account.has_ads_account && (
              <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                AdMob
              </span>
            )}
            {account.has_firebase && (
              <span className="rounded-md bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
                Firebase
              </span>
            )}
            {account.has_cloud_console && (
              <span className="rounded-md bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                Cloud
              </span>
            )}
          </div>

          {/* Price */}
          <div className="flex items-center justify-between border-t border-border pt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground">
                {formatPrice(account.price)}
              </span>
              {account.original_price && (
                <span className="text-sm text-muted line-through">
                  {formatPrice(account.original_price)}
                </span>
              )}
            </div>
            <span className="rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-white">
              View Details
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
