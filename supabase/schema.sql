-- =====================================================================
-- Crumb, Wick & Vine — database schema (Supabase / PostgreSQL)
-- Run this whole file once in: Supabase Dashboard -> SQL Editor -> New query
-- Safe to re-run: uses IF NOT EXISTS / DROP ... IF EXISTS where possible.
-- =====================================================================

create extension if not exists pgcrypto;

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Users (customers are auto-registered on first successful OTP)
-- Admin access is decided by admin_allowlist, not by this table.
-- ---------------------------------------------------------------------
create table if not exists users (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null unique,                 -- E.164, e.g. +919876543210
  name        text,
  address     text,
  role        text not null default 'customer' check (role in ('customer','staff','owner')),
  created_at  timestamptz not null default now()
);

create table if not exists admin_allowlist (
  phone       text primary key,                     -- E.164
  name        text,
  role        text not null check (role in ('owner','staff')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------
create table if not exists categories (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  slug            text not null unique,
  sort_order      int  not null default 0,
  is_active       boolean not null default true,
  age_restricted  boolean not null default false,   -- true for wines
  created_at      timestamptz not null default now()
);

create table if not exists products (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  name            text not null,
  category_id     uuid references categories(id) on delete set null,
  description     text not null default '',
  price           numeric(10,2) not null check (price >= 0),
  discount_price  numeric(10,2) check (discount_price is null or discount_price >= 0),
  stock           int  not null default 0 check (stock >= 0),
  sku             text,
  tags            text[] not null default '{}',
  status          text not null default 'active' check (status in ('active','hidden','out_of_stock')),
  featured        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists products_category_idx on products(category_id);
create index if not exists products_status_idx on products(status);

create table if not exists product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products(id) on delete cascade,
  label       text not null,                         -- "1 kg", "Lavender", "750 ml"
  price       numeric(10,2) not null check (price >= 0),
  sort_order  int not null default 0
);
create index if not exists variants_product_idx on product_variants(product_id);

create table if not exists product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products(id) on delete cascade,
  url         text not null,
  sort_order  int not null default 0,
  is_main     boolean not null default false
);
create index if not exists images_product_idx on product_images(product_id);

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create sequence if not exists order_no_seq start 10001;

create table if not exists orders (
  id              uuid primary key default gen_random_uuid(),
  order_no        text not null unique default ('ORD-' || nextval('order_no_seq')),
  user_id         uuid references users(id) on delete set null,
  customer_name   text not null default '',          -- snapshot at order time
  customer_phone  text not null,                     -- snapshot at order time
  status          text not null default 'pending'
                  check (status in ('pending','confirmed','preparing','out_for_delivery','delivered','cancelled')),
  total           numeric(10,2) not null check (total >= 0),
  delivery_date   date,
  address         text,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists orders_created_idx on orders(created_at desc);
create index if not exists orders_status_idx on orders(status);
create index if not exists orders_user_idx on orders(user_id);

create table if not exists order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id) on delete cascade,
  product_id     uuid references products(id) on delete set null,
  product_name   text not null,                      -- snapshot
  category_slug  text,                               -- snapshot, used for the category filter
  variant        text,
  qty            int not null check (qty > 0),
  price          numeric(10,2) not null check (price >= 0)
);
create index if not exists order_items_order_idx on order_items(order_id);
create index if not exists order_items_cat_idx on order_items(category_slug);

-- One payment record per order (payment itself happens over WhatsApp / at store)
create table if not exists payments (
  order_id       uuid primary key references orders(id) on delete cascade,
  method         text check (method in ('upi','cod','bank_transfer','card_store')),
  status         text not null default 'unpaid' check (status in ('unpaid','partial','paid','refunded')),
  amount_paid    numeric(10,2) not null default 0 check (amount_paid >= 0),
  refund_amount  numeric(10,2) not null default 0 check (refund_amount >= 0),
  reference_no   text,
  proof_url      text,                               -- path inside the private 'payment-proofs' bucket
  paid_at        timestamptz,
  notes          text,
  updated_at     timestamptz not null default now()
);
create index if not exists payments_status_idx on payments(status);
create index if not exists payments_paid_at_idx on payments(paid_at);

create table if not exists order_status_history (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders(id) on delete cascade,
  status      text not null,
  note        text,
  changed_by  text,                                  -- phone of the admin, or 'customer'
  created_at  timestamptz not null default now()
);
create index if not exists history_order_idx on order_status_history(order_id, created_at);

-- ---------------------------------------------------------------------
-- Settings (key/value) — edited from Admin -> Settings
-- ---------------------------------------------------------------------
create table if not exists settings (
  key    text primary key,
  value  jsonb not null
);

-- ---------------------------------------------------------------------
-- OTP codes. Only a salted HMAC hash is stored, never the code itself.
-- The same table is the send-log used for rate limiting.
-- ---------------------------------------------------------------------
create table if not exists otp_codes (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null,
  purpose     text not null default 'customer' check (purpose in ('customer','admin')),
  code_hash   text not null,
  ip          text,
  attempts    int not null default 0,
  consumed    boolean not null default false,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists otp_phone_idx on otp_codes(phone, created_at desc);
create index if not exists otp_ip_idx on otp_codes(ip, created_at desc);

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
drop trigger if exists products_updated on products;
create trigger products_updated before update on products
  for each row execute function set_updated_at();
drop trigger if exists orders_updated on orders;
create trigger orders_updated before update on orders
  for each row execute function set_updated_at();
drop trigger if exists payments_updated on payments;
create trigger payments_updated before update on payments
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security
-- The Next.js server talks to the database with the service-role key
-- (which bypasses RLS) and enforces roles itself. RLS is switched on for
-- EVERY table so the public anon key can never read private data
-- (customers, orders, payments, OTP hashes, admin phone numbers).
-- Only the public storefront catalogue is readable with the anon key.
-- ---------------------------------------------------------------------
alter table users                 enable row level security;
alter table admin_allowlist       enable row level security;
alter table categories            enable row level security;
alter table products              enable row level security;
alter table product_variants      enable row level security;
alter table product_images        enable row level security;
alter table orders                enable row level security;
alter table order_items           enable row level security;
alter table payments              enable row level security;
alter table order_status_history  enable row level security;
alter table settings              enable row level security;
alter table otp_codes             enable row level security;

drop policy if exists "public read categories" on categories;
create policy "public read categories" on categories for select using (is_active);

drop policy if exists "public read products" on products;
create policy "public read products" on products for select using (status <> 'hidden');

drop policy if exists "public read variants" on product_variants;
create policy "public read variants" on product_variants for select
  using (exists (select 1 from products p where p.id = product_id and p.status <> 'hidden'));

drop policy if exists "public read images" on product_images;
create policy "public read images" on product_images for select
  using (exists (select 1 from products p where p.id = product_id and p.status <> 'hidden'));

drop policy if exists "public read settings" on settings;
create policy "public read settings" on settings for select using (true);

-- ---------------------------------------------------------------------
-- Storage buckets
--   product-images  : public (product photos, logo, banners)
--   payment-proofs  : PRIVATE (viewed through short-lived signed URLs)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;
