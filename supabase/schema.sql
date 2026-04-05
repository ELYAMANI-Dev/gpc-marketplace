-- GPC Marketplace Supabase Schema
-- Run this in the Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users profile table (extends Supabase auth.users)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'seller' CHECK (role IN ('seller', 'superadmin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Play Console Accounts (listings)
CREATE TABLE accounts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  original_price INTEGER,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold', 'reserved', 'pending_review')),
  
  -- Account details
  developer_name TEXT NOT NULL DEFAULT '',
  playstore_url TEXT NOT NULL DEFAULT '',
  package_name TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL DEFAULT 'Personal' CHECK (account_type IN ('Personal', 'Organization')),
  account_year INTEGER NOT NULL DEFAULT 2024,
  account_age_months INTEGER NOT NULL DEFAULT 0,
  total_apps INTEGER NOT NULL DEFAULT 0,
  apps_live INTEGER NOT NULL DEFAULT 0,
  total_downloads BIGINT NOT NULL DEFAULT 0,
  monthly_revenue INTEGER NOT NULL DEFAULT 0,
  country TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('verified', 'unverified', 'pending')),
  
  -- Features
  has_merchant_account BOOLEAN DEFAULT FALSE,
  has_ads_account BOOLEAN DEFAULT FALSE,
  has_firebase BOOLEAN DEFAULT FALSE,
  has_cloud_console BOOLEAN DEFAULT FALSE,
  apps_published INTEGER NOT NULL DEFAULT 0,
  apps_suspended INTEGER NOT NULL DEFAULT 0,
  policy_strikes INTEGER NOT NULL DEFAULT 0,
  
  -- Metadata
  images TEXT[] DEFAULT '{}',
  seller_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders
CREATE TABLE orders (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  buyer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled', 'disputed')),
  total INTEGER NOT NULL CHECK (total > 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cart items
CREATE TABLE cart_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  account_id UUID REFERENCES accounts(id) ON DELETE CASCADE NOT NULL,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, account_id)
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Public profiles are viewable by everyone" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Accounts policies
CREATE POLICY "Accounts are viewable by everyone" ON accounts
  FOR SELECT USING (true);

CREATE POLICY "Sellers can insert own accounts" ON accounts
  FOR INSERT WITH CHECK (
    auth.uid() = seller_id
  );

CREATE POLICY "Sellers can update own accounts" ON accounts
  FOR UPDATE USING (auth.uid() = seller_id);

CREATE POLICY "Sellers can delete own accounts" ON accounts
  FOR DELETE USING (auth.uid() = seller_id);

-- Superadmin full access
CREATE POLICY "Superadmin full access to accounts" ON accounts
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'superadmin'
  );

CREATE POLICY "Superadmin full access to profiles" ON profiles
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'superadmin'
  );

-- Orders policies
CREATE POLICY "Users can view own orders" ON orders
  FOR SELECT USING (auth.uid() = buyer_id);

CREATE POLICY "Users can create orders" ON orders
  FOR INSERT WITH CHECK (auth.uid() = buyer_id);

-- Cart policies
CREATE POLICY "Users can view own cart" ON cart_items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own cart" ON cart_items
  FOR ALL USING (auth.uid() = user_id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'seller')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Indexes
CREATE INDEX idx_accounts_status ON accounts(status);
CREATE INDEX idx_accounts_country ON accounts(country);
CREATE INDEX idx_accounts_price ON accounts(price);
CREATE INDEX idx_accounts_seller ON accounts(seller_id);
CREATE INDEX idx_orders_buyer ON orders(buyer_id);
CREATE INDEX idx_cart_user ON cart_items(user_id);

-- Conversations (one per buyer-seller-account combo)
CREATE TABLE conversations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  account_id UUID REFERENCES accounts(id) ON DELETE CASCADE NOT NULL,
  buyer_id UUID NOT NULL,
  seller_id UUID NOT NULL,
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(account_id, buyer_id)
);

-- Messages
CREATE TABLE messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID NOT NULL,
  content TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Conversations: both buyer and seller can see their own conversations
CREATE POLICY "Users can view own conversations" ON conversations
  FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

CREATE POLICY "Buyers can create conversations" ON conversations
  FOR INSERT WITH CHECK (auth.uid() = buyer_id);

CREATE POLICY "Participants can update conversations" ON conversations
  FOR UPDATE USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- Messages: participants can see messages in their conversations
CREATE POLICY "Participants can view messages" ON messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id
      AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

CREATE POLICY "Participants can send messages" ON messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id
      AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

CREATE POLICY "Recipients can mark messages read" ON messages
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id
      AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

-- Superadmin full access to chat
CREATE POLICY "Superadmin full access to conversations" ON conversations
  FOR ALL USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'superadmin');

CREATE POLICY "Superadmin full access to messages" ON messages
  FOR ALL USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'superadmin');

CREATE INDEX idx_conversations_buyer ON conversations(buyer_id);
CREATE INDEX idx_conversations_seller ON conversations(seller_id);
CREATE INDEX idx_conversations_account ON conversations(account_id);
CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_messages_created ON messages(created_at);
