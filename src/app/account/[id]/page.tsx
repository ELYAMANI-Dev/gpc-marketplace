"use client";

import { useParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { mockAccounts, formatNumber, formatPrice, formatAge, getAccountWeight } from "@/lib/mock-data";
import { getAccountById } from "@/lib/account-actions";
import { getOrCreateConversation, getMessages, sendMessage } from "@/lib/chat-actions";
import type { Message } from "@/lib/chat-actions";
import { useAuth } from "@/lib/auth/provider";
import type { PlayConsoleAccount } from "@/lib/types";

export default function AccountDetailPage() {
  const params = useParams();
  const [account, setAccount] = useState<PlayConsoleAccount | null | undefined>(undefined);
  const { user } = useAuth();
  const [chatOpen, setChatOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatUserId, setChatUserId] = useState<string>("");
  const [newMsg, setNewMsg] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = params.id as string;
    // First check mock data
    const mock = mockAccounts.find((a) => a.id === id);
    if (mock) {
      setAccount(mock);
      return;
    }
    // Then fetch from DB
    getAccountById(id).then((res) => {
      if (res.account) {
        const a = res.account as PlayConsoleAccount;
        setAccount({
          ...a,
          sys_code: a.sys_code || `SYS-${a.id?.slice(0, 4).toUpperCase()}`,
          ref_number: a.ref_number || `No-${new Date(a.created_at).toISOString().slice(0, 10).replace(/-/g, "")}-1`,
          account_age_months: a.account_age_months || 0,
          account_type: a.account_type || "Personal",
          apps_live: a.apps_live || 0,
          apps_published: a.apps_published || 0,
          images: a.images || [],
        });
      } else {
        setAccount(null);
      }
    });
  }, [params.id]);

  const openChat = async () => {
    if (!account) return;
    setChatLoading(true);
    setChatError("");
    const res = await getOrCreateConversation(account.id);
    if (res.error) {
      setChatError(res.error);
      setChatLoading(false);
      return;
    }
    if (res.conversation) {
      setConversationId(res.conversation.id);
      const msgRes = await getMessages(res.conversation.id);
      if (msgRes.messages) {
        setMessages(msgRes.messages);
        setChatUserId(msgRes.userId || "");
      }
    }
    setChatOpen(true);
    setChatLoading(false);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const handleSend = async () => {
    if (!conversationId || !newMsg.trim()) return;
    setSending(true);
    const res = await sendMessage(conversationId, newMsg);
    if (res.message) {
      setMessages((prev) => [...prev, { ...res.message, sender_name: user?.full_name || "You" } as Message]);
      setNewMsg("");
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
    setSending(false);
  };

  const refreshMessages = async () => {
    if (!conversationId) return;
    const res = await getMessages(conversationId);
    if (res.messages) {
      setMessages(res.messages);
    }
  };

  // Auto-poll for new messages every 3 seconds when chat is open
  useEffect(() => {
    if (!chatOpen || !conversationId) return;
    const interval = setInterval(async () => {
      const res = await getMessages(conversationId);
      if (res.messages && res.messages.length !== messages.length) {
        setMessages(res.messages);
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [chatOpen, conversationId, messages.length]);

  if (account === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!account) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-foreground">Account Not Found</h1>
        <p className="mt-2 text-muted">This listing may have been removed.</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-primary px-6 py-2 text-sm font-medium text-white"
        >
          Back to Listings
        </Link>
      </div>
    );
  }

  const discount = account.original_price
    ? Math.round(
        ((account.original_price - account.price) / account.original_price) * 100
      )
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-sm text-muted">
        <Link href="/" className="hover:text-foreground">
          Marketplace
        </Link>
        <span>/</span>
        <span className="text-foreground">{account.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Header */}
          <div className="rounded-xl border border-border bg-card p-6">
            {/* Tags */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1 rounded bg-accent/10 px-2 py-0.5 text-xs font-bold text-accent">
                ⚡ {account.sys_code}
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                📌 {account.ref_number}
              </span>
              {account.verification_status === "verified" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/20 px-3 py-0.5 text-xs font-medium text-success">
                  ✓ Verified
                </span>
              )}
              <span className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                account.account_type === "Organization"
                  ? "bg-primary/10 text-primary"
                  : "bg-accent/10 text-accent"
              }`}>
                {account.account_type}
              </span>
              <span className="rounded-full bg-card-hover px-3 py-0.5 text-xs font-medium text-foreground">
                {account.country}
              </span>
              <span className="rounded-full bg-success/10 px-3 py-0.5 text-xs font-medium text-success">
                {account.apps_live} Live
              </span>
              {account.status === "reserved" && (
                <span className="rounded-full bg-warning px-3 py-0.5 text-xs font-bold text-black">
                  Reserved
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              【{account.account_year} / {account.country} / {account.account_type} / {account.apps_live} Live】
            </h1>
            <p className="mt-1 text-sm text-muted">
              {getAccountWeight(account.account_age_months)} • {formatAge(account.account_age_months)} old • {account.apps_live} live app{account.apps_live !== 1 ? "s" : ""}
            </p>
            <p className="mt-3 text-muted leading-relaxed">{account.description}</p>

            {/* Developer Info */}
            {(account.developer_name || account.playstore_url || account.package_name) && (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                {account.developer_name && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-card-hover px-3 py-1.5 text-xs font-medium text-foreground">
                    <svg className="h-3.5 w-3.5 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    {account.developer_name}
                  </span>
                )}
                {account.package_name && (
                  <a
                    href={`https://play.google.com/store/apps/details?id=${account.package_name}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-success/10 px-3 py-1.5 text-xs font-medium text-success hover:bg-success/20 transition-colors"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.199l2.302 2.302a1 1 0 010 1.38l-2.302 2.302L15.396 12l2.302-3.492zM5.864 2.658L16.8 8.99l-2.302 2.302L5.864 2.658z" />
                    </svg>
                    {account.package_name}
                  </a>
                )}
                {account.playstore_url && (
                  <a
                    href={account.playstore_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    View on Play Store
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Key Metrics */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Account Metrics</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg bg-background p-4 text-center">
                <p className="text-2xl font-bold text-foreground">{account.total_apps}</p>
                <p className="mt-1 text-xs text-muted">Total Apps</p>
              </div>
              <div className="rounded-lg bg-background p-4 text-center">
                <p className="text-2xl font-bold text-foreground">{formatNumber(account.total_downloads)}</p>
                <p className="mt-1 text-xs text-muted">Total Downloads</p>
              </div>
              <div className="rounded-lg bg-background p-4 text-center">
                <p className="text-2xl font-bold text-success">{formatPrice(account.monthly_revenue)}</p>
                <p className="mt-1 text-xs text-muted">Monthly Revenue</p>
              </div>
              <div className="rounded-lg bg-background p-4 text-center">
                <p className="text-2xl font-bold text-foreground">{formatAge(account.account_age_months)}</p>
                <p className="mt-1 text-xs text-muted">Account Age</p>
              </div>
            </div>
          </div>

          {/* App Details */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold text-foreground">App Portfolio</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-lg bg-background p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <svg className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{account.apps_published} Published</p>
                  <p className="text-xs text-muted">Active apps</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-background p-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${account.apps_suspended > 0 ? 'bg-danger/10' : 'bg-success/10'}`}>
                  <svg className={`h-5 w-5 ${account.apps_suspended > 0 ? 'text-danger' : 'text-success'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{account.apps_suspended} Suspended</p>
                  <p className="text-xs text-muted">Removed apps</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-background p-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${account.policy_strikes > 0 ? 'bg-danger/10' : 'bg-success/10'}`}>
                  <svg className={`h-5 w-5 ${account.policy_strikes > 0 ? 'text-danger' : 'text-success'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{account.policy_strikes} Strikes</p>
                  <p className="text-xs text-muted">Policy violations</p>
                </div>
              </div>
            </div>
          </div>

          {/* Integrations */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Integrations & Features</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Merchant Account", active: account.has_merchant_account, color: "primary" },
                { label: "AdMob / Ads", active: account.has_ads_account, color: "accent" },
                { label: "Firebase", active: account.has_firebase, color: "warning" },
                { label: "Cloud Console", active: account.has_cloud_console, color: "success" },
              ].map((feature) => (
                <div
                  key={feature.label}
                  className={`rounded-lg border p-3 text-center ${
                    feature.active
                      ? `border-${feature.color}/30 bg-${feature.color}/5`
                      : "border-border bg-background opacity-50"
                  }`}
                >
                  <div className="mb-1 text-lg">
                    {feature.active ? "✅" : "❌"}
                  </div>
                  <p className="text-xs font-medium text-foreground">{feature.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar - Purchase */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4">
            <div className="rounded-xl border border-border bg-card p-6">
              <div className="mb-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-foreground">{formatPrice(account.price)}</span>
                  {account.original_price && (
                    <span className="text-lg text-muted line-through">{formatPrice(account.original_price)}</span>
                  )}
                </div>
                {discount && (
                  <p className="mt-1 text-sm font-medium text-danger">Save {discount}%</p>
                )}
              </div>

              {account.status === "available" ? (
                <div className="space-y-3">
                  <button className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover">
                    Add to Cart
                  </button>
                  <button className="w-full rounded-xl border border-border py-3 text-sm font-semibold text-foreground transition-colors hover:bg-card-hover">
                    Buy Now
                  </button>
                </div>
              ) : (
                <button
                  disabled
                  className="w-full rounded-xl bg-muted/20 py-3 text-sm font-semibold text-muted"
                >
                  Currently Reserved
                </button>
              )}

              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {[
                  "Escrow payment protection",
                  "Verified by our team",
                  "Transfer assistance included",
                  "48h money-back guarantee",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2 text-xs text-muted">
                    <svg className="h-3.5 w-3.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Seller info */}
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-3 text-sm font-semibold text-foreground">Seller Information</h3>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
                  S
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Verified Seller</p>
                  <p className="text-xs text-muted">Member since 2023 • 50+ sales</p>
                </div>
              </div>
              {user ? (
                <button
                  onClick={openChat}
                  disabled={chatLoading}
                  className="mt-3 w-full rounded-lg bg-accent py-2.5 text-xs font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {chatLoading ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  )}
                  {chatLoading ? "Opening Chat..." : "Chat with Seller"}
                </button>
              ) : (
                <Link href="/login" className="mt-3 block w-full rounded-lg border border-border py-2 text-center text-xs font-medium text-foreground transition-colors hover:bg-card-hover">
                  Login to Contact Seller
                </Link>
              )}
              {chatError && <p className="mt-2 text-xs text-danger">{chatError}</p>}
            </div>

            {/* Chat Panel */}
            {chatOpen && conversationId && (
              <div className="rounded-xl border border-accent/30 bg-card overflow-hidden">
                <div className="flex items-center justify-between bg-accent/10 px-4 py-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <svg className="h-4 w-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    Chat
                  </h3>
                  <div className="flex items-center gap-2">
                    <button onClick={refreshMessages} className="text-xs text-accent hover:text-accent/80">Refresh</button>
                    <button onClick={() => setChatOpen(false)} className="text-muted hover:text-foreground text-lg">&times;</button>
                  </div>
                </div>
                <div className="h-64 overflow-y-auto p-4 space-y-3 bg-background">
                  {messages.length === 0 && (
                    <p className="text-center text-xs text-muted py-8">No messages yet. Say hello!</p>
                  )}
                  {messages.map((msg) => {
                    const isMe = msg.sender_id === chatUserId;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[80%] rounded-xl px-3 py-2 ${
                          isMe ? "bg-primary text-white" : "bg-card border border-border text-foreground"
                        }`}>
                          <p className={`text-[10px] font-medium mb-0.5 ${isMe ? "text-white/70" : "text-muted"}`}>
                            {isMe ? "You" : msg.sender_name}
                          </p>
                          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          <p className={`text-[9px] mt-1 ${isMe ? "text-white/50" : "text-muted"}`}>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>
                <div className="border-t border-border p-3 flex gap-2">
                  <input
                    type="text"
                    value={newMsg}
                    onChange={(e) => setNewMsg(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder="Type a message..."
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder-muted outline-none focus:border-accent"
                  />
                  <button
                    onClick={handleSend}
                    disabled={sending || !newMsg.trim()}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
                  >
                    {sending ? "..." : "Send"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
