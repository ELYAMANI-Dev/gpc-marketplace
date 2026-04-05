"use server";

import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

let _serviceClient: ReturnType<typeof createSupabaseClient> | null = null;
function getServiceClient() {
  if (!_serviceClient) {
    _serviceClient = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _serviceClient;
}

export interface Conversation {
  id: string;
  account_id: string;
  buyer_id: string;
  seller_id: string;
  last_message_at: string;
  created_at: string;
  account_title?: string;
  other_user_name?: string;
  last_message?: string;
  unread_count?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  sender_name?: string;
}

// Start or get existing conversation for a buyer on an account
export async function getOrCreateConversation(accountId: string): Promise<{ error?: string; conversation?: Conversation }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const admin = getServiceClient();

  // Get the account to find the seller
  const { data: account } = await admin
    .from("accounts")
    .select("seller_id, title")
    .eq("id", accountId)
    .single() as { data: { seller_id: string; title: string } | null };

  if (!account) return { error: "Account not found" };
  if (account.seller_id === user.id) return { error: "You cannot chat with yourself" };

  // Check if conversation exists
  const { data: existing } = await admin
    .from("conversations")
    .select("*")
    .eq("account_id", accountId)
    .eq("buyer_id", user.id)
    .single() as { data: Conversation | null };

  if (existing) return { conversation: existing };

  // Create new conversation
  const { data: conv, error } = await (admin
    .from("conversations") as ReturnType<typeof admin.from>)
    .insert({
      account_id: accountId,
      buyer_id: user.id,
      seller_id: account.seller_id,
    })
    .select()
    .single() as { data: Conversation | null; error: { message: string } | null };

  if (error) return { error: error.message };
  return { conversation: conv ?? undefined };
}

// Get all conversations for the current user
export async function getMyConversations() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated", conversations: [] };

  const admin = getServiceClient();

  // Get conversations where user is buyer or seller
  const { data: convs, error } = await admin
    .from("conversations")
    .select("*")
    .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
    .order("last_message_at", { ascending: false })
    .limit(50) as { data: Conversation[] | null; error: { message: string } | null };

  if (error || !convs?.length) return { error: error?.message, conversations: [] };

  // Batch fetch all related data in parallel
  const accountIds = [...new Set(convs.map((c) => c.account_id))];
  const otherUserIds = [...new Set(convs.map((c) =>
    c.buyer_id === user.id ? c.seller_id : c.buyer_id
  ))];
  const convIds = convs.map((c) => c.id);

  type TitleRow = { id: string; title: string };
  type NameRow = { id: string; full_name: string };
  type MsgRow = { conversation_id: string; content: string; created_at: string };
  type UnreadRow = { conversation_id: string };

  const [accountsRes, profilesRes, lastMsgsRes, unreadRes] = await Promise.all([
    admin.from("accounts").select("id, title").in("id", accountIds) as unknown as Promise<{ data: TitleRow[] | null }>,
    admin.from("profiles").select("id, full_name").in("id", otherUserIds) as unknown as Promise<{ data: NameRow[] | null }>,
    admin.from("messages").select("conversation_id, content, created_at")
      .in("conversation_id", convIds)
      .order("created_at", { ascending: false }) as unknown as Promise<{ data: MsgRow[] | null }>,
    admin.from("messages").select("conversation_id")
      .in("conversation_id", convIds)
      .eq("is_read", false)
      .neq("sender_id", user.id) as unknown as Promise<{ data: UnreadRow[] | null }>,
  ]);

  const titleMap = new Map((accountsRes.data || []).map((a) => [a.id, a.title]));
  const nameMap = new Map((profilesRes.data || []).map((p) => [p.id, p.full_name]));

  // Get first (latest) message per conversation
  const lastMsgMap = new Map<string, string>();
  for (const m of lastMsgsRes.data || []) {
    if (!lastMsgMap.has(m.conversation_id)) {
      lastMsgMap.set(m.conversation_id, m.content);
    }
  }

  // Count unreads per conversation
  const unreadMap = new Map<string, number>();
  for (const m of unreadRes.data || []) {
    unreadMap.set(m.conversation_id, (unreadMap.get(m.conversation_id) || 0) + 1);
  }

  const enriched: Conversation[] = convs.map((conv) => {
    const otherId = conv.buyer_id === user.id ? conv.seller_id : conv.buyer_id;
    return {
      ...conv,
      account_title: titleMap.get(conv.account_id) || "Unknown Account",
      other_user_name: nameMap.get(otherId) || "Unknown User",
      last_message: lastMsgMap.get(conv.id) || "",
      unread_count: unreadMap.get(conv.id) || 0,
    };
  });

  return { conversations: enriched };
}

// Get messages for a conversation
export async function getMessages(conversationId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated", messages: [] };

  const admin = getServiceClient();

  // Verify user is participant
  const { data: conv } = await admin
    .from("conversations")
    .select("buyer_id, seller_id")
    .eq("id", conversationId)
    .single() as { data: { buyer_id: string; seller_id: string } | null };

  if (!conv || (conv.buyer_id !== user.id && conv.seller_id !== user.id)) {
    return { error: "Access denied", messages: [] };
  }

  // Fetch messages and profiles in parallel
  const { data: msgs, error } = await admin
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(200) as { data: Message[] | null; error: { message: string } | null };

  if (error) return { error: error.message, messages: [] };

  const senderIds = [...new Set((msgs || []).map((m) => m.sender_id))];

  // Fetch profiles + mark unread as read in parallel
  const hasUnread = (msgs || []).some(
    (m) => !m.is_read && m.sender_id !== user.id
  );

  const [profilesRes] = await Promise.all([
    admin.from("profiles").select("id, full_name").in("id", senderIds) as unknown as Promise<{ data: { id: string; full_name: string }[] | null }>,
    // Only run mark-read if there are actually unread messages
    hasUnread
      ? (admin
          .from("messages") as ReturnType<typeof admin.from>)
          .update({ is_read: true })
          .eq("conversation_id", conversationId)
          .eq("is_read", false)
          .neq("sender_id", user.id)
      : Promise.resolve(),
  ]);

  const nameMap = new Map<string, string>();
  for (const p of profilesRes.data || []) {
    nameMap.set(p.id, p.full_name);
  }

  const enriched: Message[] = (msgs || []).map((m) => ({
    ...m,
    sender_name: nameMap.get(m.sender_id) || "Unknown",
  }));

  return { messages: enriched, userId: user.id };
}

// Send a message
export async function sendMessage(conversationId: string, content: string): Promise<{ error?: string; message?: Message }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  if (!content.trim()) return { error: "Message cannot be empty" };

  const admin = getServiceClient();

  // Verify user is participant
  const { data: conv } = await admin
    .from("conversations")
    .select("buyer_id, seller_id")
    .eq("id", conversationId)
    .single() as { data: { buyer_id: string; seller_id: string } | null };

  if (!conv || (conv.buyer_id !== user.id && conv.seller_id !== user.id)) {
    return { error: "Access denied" };
  }

  const { data: msg, error } = await (admin
    .from("messages") as ReturnType<typeof admin.from>)
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: content.trim(),
    })
    .select()
    .single() as { data: Message | null; error: { message: string } | null };

  if (error) return { error: error.message };

  // Update last_message_at
  await (admin
    .from("conversations") as ReturnType<typeof admin.from>)
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", conversationId);

  return { message: msg as Message };
}

// Get total unread message count for the current user
export async function getUnreadCount() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { count: 0 };

  const admin = getServiceClient();

  // Get all conversations where user is participant
  const { data: convs } = await admin
    .from("conversations")
    .select("id")
    .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`) as { data: { id: string }[] | null };

  if (!convs || convs.length === 0) return { count: 0 };

  const convIds = convs.map((c) => c.id);

  const { count } = await admin
    .from("messages")
    .select("*", { count: "exact", head: true })
    .in("conversation_id", convIds)
    .eq("is_read", false)
    .neq("sender_id", user.id);

  return { count: count || 0 };
}
