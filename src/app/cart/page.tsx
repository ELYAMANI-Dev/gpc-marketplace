"use client";

import { useState } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/mock-data";
import { mockAccounts } from "@/lib/mock-data";
import { PlayConsoleAccount } from "@/lib/types";

export default function CartPage() {
  // Demo: use first 2 accounts as cart items
  const [cartItems, setCartItems] = useState<PlayConsoleAccount[]>([
    mockAccounts[0],
    mockAccounts[3],
  ]);

  const total = cartItems.reduce((sum, item) => sum + item.price, 0);

  const removeItem = (id: string) => {
    setCartItems(cartItems.filter((item) => item.id !== id));
  };

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-card">
          <svg
            className="h-8 w-8 text-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"
            />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-foreground">Your cart is empty</h1>
        <p className="mt-2 text-muted">Browse our marketplace to find the perfect account</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white"
        >
          Browse Accounts
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Shopping Cart</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Cart items */}
        <div className="lg:col-span-2 space-y-3">
          {cartItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary/10">
                <svg
                  className="h-7 w-7 text-primary"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <Link
                  href={`/account/${item.id}`}
                  className="text-sm font-semibold text-foreground hover:text-primary truncate block"
                >
                  {item.title}
                </Link>
                <p className="text-xs text-muted">
                  {item.country} • {item.total_apps} apps • {item.verification_status}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-foreground">{formatPrice(item.price)}</p>
                <button
                  onClick={() => removeItem(item.id)}
                  className="text-xs text-danger hover:text-danger/80"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Order summary */}
        <div>
          <div className="sticky top-24 rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Order Summary</h2>
            <div className="space-y-2 border-b border-border pb-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Subtotal ({cartItems.length} items)</span>
                <span className="text-foreground">{formatPrice(total)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Escrow Fee (2%)</span>
                <span className="text-foreground">{formatPrice(total * 0.02)}</span>
              </div>
            </div>
            <div className="mt-4 flex justify-between">
              <span className="text-base font-semibold text-foreground">Total</span>
              <span className="text-xl font-bold text-foreground">
                {formatPrice(total * 1.02)}
              </span>
            </div>
            <button className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover">
              Proceed to Checkout
            </button>
            <p className="mt-3 text-center text-xs text-muted">
              Protected by escrow. Funds released after verified transfer.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
