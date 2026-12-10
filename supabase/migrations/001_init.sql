-- ============================================================
-- ShopKhata — Supabase (PostgreSQL) schema, RLS & functions
-- The web app's data layer (src/lib/store.ts) mirrors this
-- schema 1:1 so the local demo store can be swapped for the
-- Supabase client without UI changes.
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- profiles & roles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('owner','manager','cashier','milkstaff','customer')),
  customer_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  mobile text not null,
  address text default '',
  active boolean not null default true,
  login_enabled boolean not null default false,
  opening_balance numeric(12,2) not null default 0,
  default_milk_qty numeric(6,2) not null default 0,
  notes text default '',
  created_at timestamptz not null default now()
);
alter table public.profiles add constraint fk_profile_customer
  foreign key (customer_id) references public.customers(id);

create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null, mobile text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  linked_customer_id uuid references public.customers(id),
  requested_at timestamptz not null default now(),
  decided_at timestamptz
);

-- ---------- catalogue ----------
create table public.categories ( id uuid primary key default gen_random_uuid(), name text unique not null );
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid references public.categories(id),
  unit text not null default 'pc',
  price numeric(12,2) not null check (price >= 0),
  cost_price numeric(12,2) not null default 0,
  stock numeric(12,2) not null default 0 check (stock >= 0),
  min_stock numeric(12,2) not null default 0,
  active boolean not null default true,
  description text default ''
);
create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  changed_on date not null default current_date,
  old_price numeric(12,2) not null, new_price numeric(12,2) not null,
  changed_by uuid references public.profiles(id)
);
create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  moved_on date not null default current_date,
  move_type text not null check (move_type in ('in','out','adjust')),
  qty numeric(12,2) not null,
  note text default ''
);

-- ---------- milk ----------
create table public.milk_rates (
  id uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date date,                      -- null = open-ended
  rate numeric(10,2) not null check (rate > 0),
  customer_id uuid references public.customers(id),   -- null = shop default
  check (end_date is null or end_date >= start_date)
);
create index idx_milk_rates_dates on public.milk_rates (start_date, end_date);

create table public.milk_entries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  entry_date date not null,
  qty numeric(6,2) not null default 0 check (qty >= 0),
  absent boolean not null default false,
  rate numeric(10,2) not null,        -- snapshot at entry time (historical protection)
  amount numeric(12,2) not null,      -- qty * rate snapshot
  unique (customer_id, entry_date)
);
create index idx_milk_entries_date on public.milk_entries (entry_date);

-- ---------- money ----------
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  product_id uuid not null references public.products(id),
  product_name text not null,          -- snapshot
  unit text not null,
  qty numeric(12,2) not null check (qty > 0),
  unit_price numeric(12,2) not null,   -- snapshot: old sales keep old price
  amount numeric(12,2) not null,
  purchased_on date not null default current_date,
  created_by uuid references public.profiles(id)
);
create table public.other_charges (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  description text not null, amount numeric(12,2) not null check (amount > 0),
  charge_date date not null default current_date, note text default '',
  created_by uuid references public.profiles(id)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('cash','upi','bank','other')),
  paid_on date not null default current_date,
  ref text default '', note text default '',
  created_by uuid references public.profiles(id)
);
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  snapshot jsonb not null,             -- full frozen bill (milk days, lines, totals)
  total numeric(12,2) not null,
  generated_at timestamptz not null default now(),
  generated_by uuid references public.profiles(id),
  unique (customer_id, month)
);

-- ---------- staff ----------
create table public.workers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, name text not null, mobile text default '',
  role text default 'Helper', joining_date date not null default current_date,
  monthly_salary numeric(12,2) not null default 0,
  active boolean not null default true, notes text default ''
);
create table public.advances (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id),
  advance_date date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  reason text default '', method text not null default 'cash',
  created_by uuid references public.profiles(id)
);
create table public.salary_payments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id),
  month text not null, amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default current_date, method text not null default 'cash',
  created_by uuid references public.profiles(id)
);

-- ---------- suppliers ----------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, name text not null, mobile text default '',
  address text default '', products text default '',
  opening_balance numeric(12,2) not null default 0,
  notes text default '', active boolean not null default true
);
create table public.supplier_purchases (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id),
  purchase_date date not null default current_date,
  description text not null, amount numeric(12,2) not null check (amount > 0),
  created_by uuid references public.profiles(id)
);
create table public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id),
  paid_on date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'cash', ref text default '',
  created_by uuid references public.profiles(id)
);

-- ---------- expenses, cash, system ----------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null, description text default '',
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'cash', note text default '',
  created_by uuid references public.profiles(id)
);
create table public.cash_closings (
  id uuid primary key default gen_random_uuid(),
  closing_date date unique not null,
  opening numeric(12,2) not null, cash_in numeric(12,2) not null,
  cash_out numeric(12,2) not null, expected numeric(12,2) not null,
  actual numeric(12,2) not null, note text default '',
  closed_by uuid references public.profiles(id)
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  user_id uuid references public.profiles(id),
  action text not null, entity text not null, entity_id text not null default '',
  old_value jsonb, new_value jsonb, detail text default ''
);
create table public.settings (
  id int primary key default 1 check (id = 1),
  shop_name text not null, owner_name text default '', mobile text default '',
  address text default '', opening_cash numeric(12,2) not null default 0,
  milk_cost_per_l numeric(10,2) not null default 0
);

-- ============================================================
-- Server-side business logic (trusted, SECURITY DEFINER)
-- ============================================================

-- Customer balance: opening + milk + purchases + charges − payments
create or replace function public.customer_balance(p_customer uuid, p_up_to date default null)
returns numeric language sql stable as $$
  select coalesce((select opening_balance from customers where id = p_customer), 0)
    + coalesce((select sum(amount) from milk_entries where customer_id = p_customer and not absent and (p_up_to is null or entry_date <= p_up_to)), 0)
    + coalesce((select sum(amount) from purchases where customer_id = p_customer and (p_up_to is null or purchased_on <= p_up_to)), 0)
    + coalesce((select sum(amount) from other_charges where customer_id = p_customer and (p_up_to is null or charge_date <= p_up_to)), 0)
    - coalesce((select sum(amount) from payments where customer_id = p_customer and (p_up_to is null or paid_on <= p_up_to)), 0);
$$;

-- Record a purchase atomically: ledger row + inventory decrement + audit
create or replace function public.record_purchase(
  p_customer uuid, p_product uuid, p_qty numeric, p_date date, p_price numeric default null
) returns uuid language plpgsql security definer as $$
declare v_id uuid; v_price numeric; v_stock numeric;
begin
  if not public.is_staff(auth.uid()) then raise exception 'forbidden'; end if;
  select price, stock into v_price, v_stock from products where id = p_product for update;
  if v_stock < p_qty then raise exception 'insufficient stock'; end if;
  v_price := coalesce(p_price, v_price);
  insert into purchases (customer_id, product_id, product_name, unit, qty, unit_price, amount, purchased_on, created_by)
    select p_customer, p_product, name, unit, p_qty, v_price, round(p_qty * v_price, 2), p_date, auth.uid()
    from products where id = p_product returning id into v_id;
  update products set stock = stock - p_qty where id = p_product;
  insert into stock_moves (product_id, moved_on, move_type, qty, note)
    values (p_product, p_date, 'out', -p_qty, 'sold via record_purchase');
  insert into audit_logs (user_id, action, entity, entity_id, detail)
    values (auth.uid(), 'CREATE', 'purchase', v_id::text, 'purchase recorded');
  return v_id;
end $$;

-- helpers used by RLS
create or replace function public.profile_role(p uuid) returns text language sql stable security definer as
$$ select role from profiles where id = p $$;
create or replace function public.is_staff(p uuid) returns boolean language sql stable security definer as
$$ select coalesce((select role in ('owner','manager','cashier','milkstaff') from profiles where id = p), false) $$;
create or replace function public.is_admin(p uuid) returns boolean language sql stable security definer as
$$ select coalesce((select role in ('owner','manager') from profiles where id = p), false) $$;
create or replace function public.my_customer(p uuid) returns uuid language sql stable security definer as
$$ select customer_id from profiles where id = p $$;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.access_requests enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.stock_moves enable row level security;
alter table public.milk_rates enable row level security;
alter table public.milk_entries enable row level security;
alter table public.purchases enable row level security;
alter table public.other_charges enable row level security;
alter table public.payments enable row level security;
alter table public.bills enable row level security;
alter table public.workers enable row level security;
alter table public.advances enable row level security;
alter table public.salary_payments enable row level security;
alter table public.suppliers enable row level security;
alter table public.supplier_purchases enable row level security;
alter table public.supplier_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.cash_closings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.settings enable row level security;

-- staff: full read; writes restricted per role in policies below
create policy staff_read_customers on public.customers for select using (public.is_staff(auth.uid()));
create policy admin_write_customers on public.customers for all using (public.is_admin(auth.uid()));

-- CUSTOMERS (role=customer): READ-ONLY, ONLY THEIR OWN ROWS.
-- No insert/update/delete policies exist for them anywhere —
-- absence of a policy = deny.
create policy customer_own_profile on public.profiles for select using (id = auth.uid());
create policy customer_own_record on public.customers for select using (id = public.my_customer(auth.uid()));
create policy customer_own_milk on public.milk_entries for select using (customer_id = public.my_customer(auth.uid()));
create policy customer_own_purchases on public.purchases for select using (customer_id = public.my_customer(auth.uid()));
create policy customer_own_charges on public.other_charges for select using (customer_id = public.my_customer(auth.uid()));
create policy customer_own_payments on public.payments for select using (customer_id = public.my_customer(auth.uid()));
create policy customer_own_bills on public.bills for select using (customer_id = public.my_customer(auth.uid()));
create policy customer_rates_read on public.milk_rates for select using (true);
create policy customer_catalogue_read on public.products for select using (active);
create policy customer_categories_read on public.categories for select using (true);

-- staff write policies (role-checked server-side)
create policy staff_milk_write on public.milk_entries for all using (
  public.profile_role(auth.uid()) in ('owner','manager','milkstaff'));
create policy staff_money_write on public.payments for insert with check (
  public.profile_role(auth.uid()) in ('owner','manager','cashier'));
create policy staff_purchases_write on public.purchases for insert with check (
  public.profile_role(auth.uid()) in ('owner','manager','cashier'));
create policy admin_only_settings on public.settings for all using (public.profile_role(auth.uid()) = 'owner');
create policy audit_read on public.audit_logs for select using (public.is_admin(auth.uid()));
create policy audit_insert on public.audit_logs for insert with check (public.is_staff(auth.uid()));
create policy staff_read_all on public.products for select using (public.is_staff(auth.uid()));
create policy staff_write_products on public.products for all using (public.profile_role(auth.uid()) in ('owner','manager'));
create policy staff_read_workers on public.workers for select using (public.is_admin(auth.uid()));
create policy staff_write_workers on public.workers for all using (public.is_admin(auth.uid()));
create policy staff_read_suppliers on public.suppliers for select using (public.is_admin(auth.uid()));
create policy staff_write_suppliers on public.suppliers for all using (public.is_admin(auth.uid()));
create policy staff_read_expenses on public.expenses for select using (public.is_admin(auth.uid()));
create policy staff_write_expenses on public.expenses for all using (public.is_admin(auth.uid()));
create policy staff_read_closings on public.cash_closings for select using (public.is_admin(auth.uid()));
create policy staff_write_closings on public.cash_closings for all using (public.is_admin(auth.uid()));

-- seed shop settings row
insert into public.settings (shop_name) values ('Bilal Dairy & General Store');
