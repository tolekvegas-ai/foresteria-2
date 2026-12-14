-- Foresteria 2.0 — schema + access rules
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false
);
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  room text,
  dimensions text,
  height text,
  status text not null default 'Do kupienia',
  price numeric(12,2) not null default 0,
  link text,
  notes text,
  category text default 'Wyposażenie',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.items enable row level security;
-- Public can view the project; only users explicitly listed as admins can change it.
create policy "profiles: read own profile" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "items: public read" on public.items for select to anon, authenticated using (true);
create policy "items: admin insert" on public.items for insert to authenticated with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true));
create policy "items: admin update" on public.items for update to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true)) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true));
create policy "items: admin delete" on public.items for delete to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true));
-- Seed inventory based on the supplied furniture/dimensions sheet.
insert into public.items(name,room,dimensions,height,status,notes,category) values
('Łóżko','Sypialnia','200 × 140 cm','45–55 cm','Do kupienia','Materac 140 × 200 cm; rama ok. 210 × 150 cm — zmierzyć przed zakupem.','Wyposażenie'),
('Szafki nocne (2 szt.)','Sypialnia','40 × 40 cm','45–55 cm','Do kupienia','','Wyposażenie'),
('Ścianka działowa','Między łóżkiem a salonem','10 × 140 cm','Do ustalenia','Do kupienia','','Wyposażenie'),
('Szafka / zabudowa TV','Na ściance, od strony sofy','38 × 140 cm','40–50 cm','Do kupienia','','Wyposażenie'),
('Sofa 2-os.','Prawa ściana, salon','85 × 175 cm','80–85 cm','Do kupienia','','Wyposażenie'),
('Stolik kawowy','Przed sofą','60 × 60 cm','40–45 cm','Do kupienia','','Wyposażenie'),
('Szafa','Lewa ściana, przy łazience','150 × 60 cm','Do sufitu','Do kupienia','Drzwi przesuwne.','Wyposażenie'),
('Lada','Przy kuchni, od prawej ściany','160 × 60 cm','ok. 90 cm','Do kupienia','','Wyposażenie'),
('Hokery (2 szt.)','Przy ladzie od strony salonu','Ø ok. 37 cm','siedzisko ok. 65 cm','Do kupienia','','Wyposażenie'),
('Zmywarka','Prawy ciąg kuchni, pod blatem','60 × 60 cm','82–87 cm','Do kupienia','','Wyposażenie'),
('Moduł zlewu','Prawy ciąg kuchni','60 × 60 cm','ok. 90 cm','Do kupienia','','Wyposażenie'),
('Moduł płyty / piekarnika','Dolny ciąg kuchni','60 × 60 cm','ok. 90 cm','Do kupienia','','Wyposażenie'),
('Lodówka (wnęka)','Przy holu','60 × 60 cm','wg modelu','Do kupienia','Sprawdzić wnękę na miejscu.','Wyposażenie'),
('Prysznic','Łazienka, pod ścianą szafy','140 × 90 cm','—','Do kupienia','','Wyposażenie'),
('Umywalka','Łazienka, lewa ściana','58 × 42 cm','ok. 85 cm','Do kupienia','','Wyposażenie'),
('Szafka w łazience','Pod umywalką, lewa ściana','60 × 45 cm','Do ustalenia','Do kupienia','','Wyposażenie'),
('WC','Łazienka, dół','50 × 75 cm','—','Do kupienia','','Wyposażenie'),
('Zabudowa w holu','Przy wejściu, TM/TT','60 × 120 cm','Do sufitu','Do kupienia','Zostawić dostęp do TM/TT.','Wyposażenie');
