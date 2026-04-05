"use client";

import { useAuth } from "@/lib/auth/provider";
import { formatPrice, formatNumber } from "@/lib/mock-data";
import { getMyAccounts, deleteAccount, updateAccount } from "@/lib/account-actions";
import { scrapePlayStore } from "@/lib/playstore-scraper";
import { getMyConversations, getMessages, sendMessage } from "@/lib/chat-actions";
import type { Conversation, Message } from "@/lib/chat-actions";
import Link from "next/link";
import { useEffect, useState, useCallback, useRef } from "react";

interface Account {
  id: string;
  title: string;
  description: string;
  price: number;
  original_price?: number;
  status: string;
  country: string;
  developer_name: string;
  playstore_url: string;
  package_name: string;
  account_age_months: number;
  total_apps: number;
  total_downloads: number;
  monthly_revenue: number;
  verification_status: string;
  has_merchant_account: boolean;
  has_ads_account: boolean;
  has_firebase: boolean;
  has_cloud_console: boolean;
  apps_published: number;
  apps_suspended: number;
  policy_strikes: number;
  seller_id: string;
  created_at: string;
}

export default function SellerDashboard() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editAccount, setEditAccount] = useState<Account | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editScrapeInput, setEditScrapeInput] = useState("");
  const [editScraping, setEditScraping] = useState(false);
  const [editScrapeError, setEditScrapeError] = useState("");
  const [activeTab, setActiveTab] = useState<"accounts" | "messages">("accounts");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [chatUserId, setChatUserId] = useState("");
  const [newMsg, setNewMsg] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    const result = await getMyAccounts();
    if (result.error) {
      setError(result.error);
    } else {
      setAccounts(result.accounts);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const loadConversations = async () => {
    setLoadingChats(true);
    const res = await getMyConversations();
    if (res.conversations) setConversations(res.conversations);
    setLoadingChats(false);
  };

  const openConversation = async (convId: string) => {
    setActiveConv(convId);
    const res = await getMessages(convId);
    if (res.messages) {
      setChatMessages(res.messages);
      setChatUserId(res.userId || "");
    }
    // Update unread count locally
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
    );
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const handleSendMsg = async () => {
    if (!activeConv || !newMsg.trim()) return;
    setSendingMsg(true);
    const res = await sendMessage(activeConv, newMsg);
    if (res.message) {
      setChatMessages((prev) => [...prev, { ...res.message, sender_name: user?.full_name || "You" } as Message]);
      setNewMsg("");
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
    setSendingMsg(false);
  };

  // Auto-poll for new messages every 3 seconds when a conversation is active
  useEffect(() => {
    if (activeTab !== "messages" || !activeConv) return;
    const interval = setInterval(async () => {
      const res = await getMessages(activeConv);
      if (res.messages && res.messages.length !== chatMessages.length) {
        setChatMessages(res.messages);
        setChatUserId(res.userId || "");
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [activeTab, activeConv, chatMessages.length]);

  // Auto-poll conversation list for new messages / unread badges
  useEffect(() => {
    if (activeTab !== "messages") return;
    const interval = setInterval(() => {
      loadConversations();
    }, 20000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    const result = await deleteAccount(deleteId);
    if (result.error) {
      setError(result.error);
    } else {
      setAccounts((prev) => prev.filter((a) => a.id !== deleteId));
      setMessage("Account deleted successfully");
      setTimeout(() => setMessage(""), 3000);
    }
    setDeleting(false);
    setDeleteId(null);
  };

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editAccount) return;
    setSaving(true);
    const formData = new FormData(e.currentTarget);
    const result = await updateAccount(editAccount.id, formData);
    if (result.error) {
      setError(result.error);
    } else {
      setMessage("Account updated successfully");
      setTimeout(() => setMessage(""), 3000);
      setEditAccount(null);
      fetchAccounts();
    }
    setSaving(false);
  };

  const handleEditScrape = async () => {
    if (!editAccount) return;
    setEditScrapeError("");
    setEditScraping(true);
    try {
      const data = await scrapePlayStore(editScrapeInput);
      if (data.error) {
        setEditScrapeError(data.error);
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
              }
            : prev
        );
      }
    } catch {
      setEditScrapeError("Failed to fetch Play Store data");
    } finally {
      setEditScraping(false);
    }
  };

  const totalValue = accounts.reduce((sum, a) => sum + a.price, 0);
  const totalRevenue = accounts.reduce((sum, a) => sum + a.monthly_revenue, 0);
  const availableCount = accounts.filter((a) => a.status === "available").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Accounts</h1>
          <p className="mt-1 text-sm text-muted">
            Manage your listed Google Play Console accounts
          </p>
          {user && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs text-muted">
                Logged in as <span className="font-medium text-foreground">{user.full_name}</span> ({user.email})
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary capitalize">
                {user.role}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                user.is_active !== false
                  ? "bg-success/10 text-success"
                  : "bg-danger/10 text-danger"
              }`}>
                {user.is_active !== false ? "Active" : "Suspended"}
              </span>
            </div>
          )}
        </div>
        <Link
          href="/sell"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          + New Listing
        </Link>
      </div>

      {/* Messages */}
      {message && (
        <div className="mb-4 rounded-lg bg-success/10 px-4 py-3 text-sm text-success">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
          <button onClick={() => setError("")} className="ml-2 underline">dismiss</button>
        </div>
      )}

      {/* Stats */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">My Listings</p>
          <p className="mt-1 text-2xl font-bold text-primary">{accounts.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Available</p>
          <p className="mt-1 text-2xl font-bold text-success">{availableCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Total Value</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{formatPrice(totalValue)}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted">Combined Revenue</p>
          <p className="mt-1 text-2xl font-bold text-accent">{formatPrice(totalRevenue)}/mo</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 border-b border-border">
        <button
          onClick={() => setActiveTab("accounts")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "accounts"
              ? "border-primary text-primary"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          My Accounts
        </button>
        <button
          onClick={() => { setActiveTab("messages"); loadConversations(); }}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors flex items-center gap-2 ${
            activeTab === "messages"
              ? "border-primary text-primary"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          Messages
          {conversations.some((c) => (c.unread_count || 0) > 0) && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white">
              {conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0)}
            </span>
          )}
        </button>
      </div>

      {/* Messages Tab */}
      {activeTab === "messages" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Conversation List */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="border-b border-border bg-background px-4 py-3">
              <h3 className="text-sm font-semibold text-foreground">Conversations</h3>
            </div>
            {loadingChats ? (
              <div className="flex justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-muted">No conversations yet</p>
                <p className="mt-1 text-xs text-muted">Buyers will be able to chat with you about your listings</p>
              </div>
            ) : (
              <div className="divide-y divide-border max-h-[500px] overflow-y-auto">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => openConversation(conv.id)}
                    className={`w-full px-4 py-3 text-left transition-colors hover:bg-card-hover ${
                      activeConv === conv.id ? "bg-primary/5 border-l-2 border-l-primary" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{conv.other_user_name}</p>
                        <p className="text-[11px] text-accent truncate">{conv.account_title}</p>
                        {conv.last_message && (
                          <p className="mt-0.5 text-xs text-muted truncate">{conv.last_message}</p>
                        )}
                      </div>
                      <div className="ml-2 flex flex-col items-end gap-1">
                        <span className="text-[10px] text-muted whitespace-nowrap">
                          {new Date(conv.last_message_at).toLocaleDateString()}
                        </span>
                        {(conv.unread_count || 0) > 0 && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white">
                            {conv.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Chat Panel */}
          <div className="lg:col-span-2 rounded-xl border border-border bg-card overflow-hidden">
            {!activeConv ? (
              <div className="flex h-[500px] items-center justify-center">
                <div className="text-center">
                  <svg className="mx-auto h-12 w-12 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <p className="mt-2 text-sm text-muted">Select a conversation to start chatting</p>
                </div>
              </div>
            ) : (
              <>
                <div className="border-b border-border bg-background px-4 py-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">
                    {conversations.find((c) => c.id === activeConv)?.other_user_name || "Chat"}
                  </h3>
                  <button onClick={() => openConversation(activeConv)} className="text-xs text-accent hover:text-accent/80">
                    Refresh
                  </button>
                </div>
                <div className="h-[400px] overflow-y-auto p-4 space-y-3 bg-background">
                  {chatMessages.length === 0 && (
                    <p className="text-center text-xs text-muted py-8">No messages yet</p>
                  )}
                  {chatMessages.map((msg) => {
                    const isMe = msg.sender_id === chatUserId;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[75%] rounded-xl px-3 py-2 ${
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
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMsg(); } }}
                    placeholder="Type a message..."
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder-muted outline-none focus:border-primary"
                  />
                  <button
                    onClick={handleSendMsg}
                    disabled={sendingMsg || !newMsg.trim()}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
                  >
                    {sendingMsg ? "..." : "Send"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Accounts Tab */}
      {activeTab === "accounts" && (
      <>
      {/* Loading */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : accounts.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-card-hover">
            <svg className="h-8 w-8 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-foreground">No listings yet</h3>
          <p className="mt-1 text-sm text-muted">Start selling by creating your first listing</p>
          <Link
            href="/sell"
            className="mt-4 inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white"
          >
            Create Listing
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((account) => (
            <div
              key={account.id}
              className="rounded-xl border border-border bg-card p-5 transition-colors hover:bg-card-hover"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      account.status === "available"
                        ? "bg-success/20 text-success"
                        : account.status === "reserved"
                        ? "bg-warning/20 text-warning"
                        : account.status === "pending_review"
                        ? "bg-warning/20 text-warning"
                        : "bg-muted/20 text-muted"
                    }`}>
                      {account.status === "pending_review" ? "Pending Review" : account.status}
                    </span>
                    {account.verification_status === "verified" && (
                      <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs text-success">&#10003; Verified</span>
                    )}
                    {account.verification_status === "pending" && (
                      <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs text-warning">&#9203; Pending</span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-foreground truncate">{account.title}</h3>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                    <span>{account.country}</span>
                    <span>&bull;</span>
                    <span>{account.apps_published} apps</span>
                    <span>&bull;</span>
                    <span>{formatNumber(account.total_downloads)} downloads</span>
                    <span>&bull;</span>
                    <span className="text-success">{formatPrice(account.monthly_revenue)}/mo</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-lg font-bold text-foreground">{formatPrice(account.price)}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => { setEditAccount(account); setEditScrapeInput(""); setEditScrapeError(""); }}
                      className="rounded-lg bg-primary/10 px-3 py-2 text-xs font-medium text-primary hover:bg-primary/20"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleteId(account.id)}
                      className="rounded-lg bg-danger/10 px-3 py-2 text-xs font-medium text-danger hover:bg-danger/20"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6">
            <h3 className="text-lg font-bold text-foreground">Delete Account</h3>
            <p className="mt-2 text-sm text-muted">
              Are you sure you want to delete this listing? This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteId(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-card-hover"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white hover:bg-danger/90 disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 overflow-y-auto py-8">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-foreground">Edit Account</h3>
              <button onClick={() => setEditAccount(null)} className="text-muted hover:text-foreground text-xl">&times;</button>
            </div>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Title</label>
                <input name="title" defaultValue={editAccount.title} required
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Description</label>
                <textarea name="description" defaultValue={editAccount.description} rows={3} required
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary resize-none" />
              </div>
              {/* Play Store Auto-Fill */}
              <div className="rounded-lg border border-accent/30 bg-accent/5 p-3">
                <p className="mb-2 text-xs font-medium text-accent">Auto-Fill from Play Store</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editScrapeInput}
                    onChange={(e) => setEditScrapeInput(e.target.value)}
                    placeholder="Developer name, app name, or package name"
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder-muted outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleEditScrape}
                    disabled={editScraping || !editScrapeInput.trim()}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/90 disabled:opacity-50 whitespace-nowrap"
                  >
                    {editScraping ? "Fetching..." : "Fetch"}
                  </button>
                </div>
                {editScrapeError && <p className="mt-1 text-xs text-danger">{editScrapeError}</p>}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Developer Name</label>
                  <input name="developer_name" value={editAccount.developer_name || ""}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, developer_name: e.target.value } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Package Name</label>
                  <input name="package_name" value={editAccount.package_name || ""}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, package_name: e.target.value } : prev)}
                    placeholder="com.example.app"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Play Store URL</label>
                  <input name="playstore_url" type="url" value={editAccount.playstore_url || ""}
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, playstore_url: e.target.value } : prev)}
                    placeholder="https://play.google.com/..."
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Price (USD)</label>
                  <input name="price" type="number" defaultValue={editAccount.price} min="1" required
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Country</label>
                  <input name="country" defaultValue={editAccount.country} required
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Age (months)</label>
                  <input name="account_age_months" type="number" defaultValue={editAccount.account_age_months} min="0"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Apps Published</label>
                  <input name="apps_published" type="number" defaultValue={editAccount.apps_published} min="0"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Downloads</label>
                  <input name="total_downloads" type="number" value={editAccount.total_downloads} min="0"
                    onChange={(e) => setEditAccount((prev) => prev ? { ...prev, total_downloads: parseInt(e.target.value) || 0 } : prev)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Revenue/mo</label>
                  <input name="monthly_revenue" type="number" defaultValue={editAccount.monthly_revenue} min="0"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Suspended</label>
                  <input name="apps_suspended" type="number" defaultValue={editAccount.apps_suspended} min="0"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Policy Strikes</label>
                  <input name="policy_strikes" type="number" defaultValue={editAccount.policy_strikes} min="0"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="hidden" name="has_merchant_account" value="false" />
                  <input type="checkbox" name="has_merchant_account" value="true" defaultChecked={editAccount.has_merchant_account}
                    className="rounded border-border" /> Merchant Account
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="hidden" name="has_ads_account" value="false" />
                  <input type="checkbox" name="has_ads_account" value="true" defaultChecked={editAccount.has_ads_account}
                    className="rounded border-border" /> Ads Account
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="hidden" name="has_firebase" value="false" />
                  <input type="checkbox" name="has_firebase" value="true" defaultChecked={editAccount.has_firebase}
                    className="rounded border-border" /> Firebase
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="hidden" name="has_cloud_console" value="false" />
                  <input type="checkbox" name="has_cloud_console" value="true" defaultChecked={editAccount.has_cloud_console}
                    className="rounded border-border" /> Cloud Console
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setEditAccount(null)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-card-hover">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50">
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
