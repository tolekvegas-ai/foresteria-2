-- FORESTERIA 2.0 — migracja i dane projektu.
-- Można uruchamiać ponownie: polityki są odtwarzane, zakupy nie są dublowane.
-- Supabase → SQL Editor → New query → wklej cały plik → Run.

create extension if not exists pgcrypto;

-- Tabele bazowe (zabezpieczenie, jeśli wcześniejszy schemat nie był kompletny).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false
);
alter table public.profiles add column if not exists is_admin boolean not null default false;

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

alter table public.items add column if not exists room text;
alter table public.items add column if not exists dimensions text;
alter table public.items add column if not exists height text;
alter table public.items add column if not exists status text not null default 'Do kupienia';
alter table public.items add column if not exists price numeric(12,2) not null default 0;
alter table public.items add column if not exists link text;
alter table public.items add column if not exists notes text;
alter table public.items add column if not exists category text default 'Wyposażenie';
alter table public.items add column if not exists sort_order integer not null default 0;
alter table public.items add column if not exists updated_at timestamptz not null default now();

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  source_group text not null default 'Własne',
  category text not null default 'Inne',
  name text not null,
  room text,
  quantity numeric(12,3) not null default 1,
  unit text not null default 'szt.',
  unit_price numeric(12,2) not null default 0,
  price numeric(12,2) not null default 0,
  purchase_min numeric(12,3),
  package_size numeric(12,3),
  package_count numeric(12,2),
  price_source text,
  vendor text,
  style text,
  link text,
  notes text,
  include_in_budget boolean not null default true,
  purchased boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Dopełnienie kolumn, jeżeli tabela istniała z wcześniejszej, niepełnej wersji.
alter table public.shopping_items add column if not exists source_key text;
alter table public.shopping_items add column if not exists source_group text not null default 'Własne';
alter table public.shopping_items add column if not exists category text not null default 'Inne';
alter table public.shopping_items add column if not exists name text;
alter table public.shopping_items add column if not exists room text;
alter table public.shopping_items add column if not exists quantity numeric(12,3) not null default 1;
alter table public.shopping_items add column if not exists unit text not null default 'szt.';
alter table public.shopping_items add column if not exists unit_price numeric(12,2) not null default 0;
alter table public.shopping_items add column if not exists price numeric(12,2) not null default 0;
alter table public.shopping_items add column if not exists purchase_min numeric(12,3);
alter table public.shopping_items add column if not exists package_size numeric(12,3);
alter table public.shopping_items add column if not exists package_count numeric(12,2);
alter table public.shopping_items add column if not exists price_source text;
alter table public.shopping_items add column if not exists vendor text;
alter table public.shopping_items add column if not exists style text;
alter table public.shopping_items add column if not exists link text;
alter table public.shopping_items add column if not exists notes text;
alter table public.shopping_items add column if not exists include_in_budget boolean not null default true;
alter table public.shopping_items add column if not exists purchased boolean not null default false;
alter table public.shopping_items add column if not exists sort_order integer not null default 0;
alter table public.shopping_items add column if not exists created_at timestamptz not null default now();
alter table public.shopping_items add column if not exists updated_at timestamptz not null default now();
create unique index if not exists shopping_items_source_key_uidx on public.shopping_items(source_key);

create table if not exists public.project_settings (
  id integer primary key check (id = 1),
  project_code text not null default 'B.3.M.07',
  location text not null default 'Gdynia Kacze Buki',
  area_m2 numeric(8,2) not null default 33.61,
  balcony_area_m2 numeric(8,2) not null default 4.14,
  room_height_m numeric(4,2) not null default 2.60,
  handover_date date default '2028-03-20',
  apartment_price numeric(12,2) default 339000,
  parking_price numeric(12,2) default 22000,
  budget_limit numeric(12,2) not null default 50000,
  base_estimate numeric(12,2) not null default 51969.81,
  reserve_rate numeric(5,4) not null default 0.10,
  estimate_with_reserve numeric(12,2) not null default 57166.79,
  legacy_budget numeric(12,2) default 34800,
  legacy_plan numeric(12,2) default 32841,
  updated_at timestamptz not null default now()
);

-- Dopełnienie ustawień, jeśli tabela powstała w starszej wersji.
alter table public.project_settings add column if not exists project_code text not null default 'B.3.M.07';
alter table public.project_settings add column if not exists location text not null default 'Gdynia Kacze Buki';
alter table public.project_settings add column if not exists area_m2 numeric(8,2) not null default 33.61;
alter table public.project_settings add column if not exists balcony_area_m2 numeric(8,2) not null default 4.14;
alter table public.project_settings add column if not exists room_height_m numeric(4,2) not null default 2.60;
alter table public.project_settings add column if not exists handover_date date default '2028-03-20';
alter table public.project_settings add column if not exists apartment_price numeric(12,2) default 339000;
alter table public.project_settings add column if not exists parking_price numeric(12,2) default 22000;
alter table public.project_settings add column if not exists budget_limit numeric(12,2) not null default 50000;
alter table public.project_settings add column if not exists base_estimate numeric(12,2) not null default 51969.81;
alter table public.project_settings add column if not exists reserve_rate numeric(5,4) not null default 0.10;
alter table public.project_settings add column if not exists estimate_with_reserve numeric(12,2) not null default 57166.79;
alter table public.project_settings add column if not exists legacy_budget numeric(12,2) default 34800;
alter table public.project_settings add column if not exists legacy_plan numeric(12,2) default 32841;
alter table public.project_settings add column if not exists updated_at timestamptz not null default now();

-- Publiczny odczyt, zapis wyłącznie dla profilu administratora.
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.shopping_items enable row level security;
alter table public.project_settings enable row level security;

drop policy if exists "profiles: read own profile" on public.profiles;
create policy "profiles: read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "items: public read" on public.items;
drop policy if exists "items: admin insert" on public.items;
drop policy if exists "items: admin update" on public.items;
drop policy if exists "items: admin delete" on public.items;
create policy "items: public read" on public.items for select to anon, authenticated using (true);
create policy "items: admin insert" on public.items for insert to authenticated
  with check (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));
create policy "items: admin update" on public.items for update to authenticated
  using (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));
create policy "items: admin delete" on public.items for delete to authenticated
  using (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

drop policy if exists "shopping_items: public read" on public.shopping_items;
drop policy if exists "shopping_items: admin insert" on public.shopping_items;
drop policy if exists "shopping_items: admin update" on public.shopping_items;
drop policy if exists "shopping_items: admin delete" on public.shopping_items;
create policy "shopping_items: public read" on public.shopping_items for select to anon, authenticated using (true);
create policy "shopping_items: admin insert" on public.shopping_items for insert to authenticated
  with check (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));
create policy "shopping_items: admin update" on public.shopping_items for update to authenticated
  using (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));
create policy "shopping_items: admin delete" on public.shopping_items for delete to authenticated
  using (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

drop policy if exists "project_settings: public read" on public.project_settings;
drop policy if exists "project_settings: admin update" on public.project_settings;
create policy "project_settings: public read" on public.project_settings for select to anon, authenticated using (true);
create policy "project_settings: admin update" on public.project_settings for update to authenticated
  using (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- Jawne uprawnienia SQL; RLS nadal ogranicza operacje zgodnie z politykami powyżej.
grant select on public.items, public.shopping_items, public.project_settings to anon, authenticated;
grant select on public.profiles to authenticated;
grant insert, update, delete on public.items, public.shopping_items to authenticated;
grant update on public.project_settings to authenticated;

insert into public.project_settings (id) values (1) on conflict (id) do nothing;


-- 18 pozycji wymiarowych z przekazanego PDF „Meble i wyposażenie”.
with inventory_seed(name, room, dimensions, height, status, price, link, notes, sort_order) as (
  values
('Łóżko','Sypialnia','200 × 140 cm (wymiar zewnętrzny na rzucie)','45–55 cm','Do kupienia',0,'','Wezgłowiem do ścianki TV; 52 cm od ściany przy stopach. Materac 140 × 200 cm daje ramę ok. 210 × 150 cm — zmierz przed zakupem.',1),
('Szafki nocne (2 szt.)','Sypialnia','40 × 40 cm','45–55 cm','Do kupienia',0,'','Po obu stronach wezgłowia.',2),
('Ścianka działowa','Między łóżkiem a salonem','10 × 140 cm','Do ustalenia','Do kupienia',0,'','Lokalizacja: między sypialnią a salonem.',3),
('Szafka / zabudowa TV','Salon – na ściance od strony sofy','38 × 140 cm','40–50 cm','Do kupienia',0,'','Na ściance działowej, od strony sofy.',4),
('Sofa 2-os.','Salon – prawa ściana','85 × 175 cm','80–85 cm','Do kupienia',0,'','Lokalizacja: prawa ściana salonu.',5),
('Stolik kawowy','Salon – przed sofą','60 × 60 cm','40–45 cm','Do kupienia',0,'','Przed sofą.',6),
('Szafa','Lewa ściana, przy łazience','150 × 60 cm','Do sufitu','Do kupienia',0,'','Drzwi przesuwne.',7),
('Lada','Kuchnia – od prawej ściany','160 × 60 cm','ok. 90 cm','Do kupienia',0,'','Przy kuchni, od prawej ściany.',8),
('Hokery (2 szt.)','Kuchnia – przy ladzie od strony salonu','średnica ok. 37 cm','siedzisko ok. 65 cm','Do kupienia',0,'','Przy ladzie od strony salonu.',9),
('Zmywarka','Kuchnia – prawy ciąg pod blatem','60 × 60 cm','82–87 cm','Do kupienia',0,'','Prawy ciąg kuchni, pod blatem.',10),
('Moduł zlewu','Kuchnia – prawy ciąg','60 × 60 cm','ok. 90 cm','Do kupienia',0,'','Prawy ciąg kuchni.',11),
('Moduł płyty / piekarnika','Kuchnia – dolny ciąg','60 × 60 cm','ok. 90 cm','Do kupienia',0,'','Dolny ciąg kuchni.',12),
('Lodówka (wnęka)','Przy holu','60 × 60 cm','Według modelu','Do kupienia',0,'','Sprawdź wnękę na miejscu.',13),
('Prysznic','Łazienka – pod ścianą szafy','140 × 90 cm','—','Do kupienia',0,'','Lokalizacja: łazienka, pod ścianą szafy.',14),
('Umywalka','Łazienka – lewa ściana','58 × 42 cm','ok. 85 cm','Do kupienia',0,'','Lokalizacja: lewa ściana łazienki.',15),
('Szafka w łazience','Pod umywalką, lewa ściana','60 × 45 cm','Do ustalenia','Do kupienia',0,'','Pod umywalką.',16),
('WC','Łazienka – dół','50 × 75 cm','—','Do kupienia',0,'','Lokalizacja: dół łazienki.',17),
('Zabudowa w holu','Hol – przy wejściu, TM/TT','60 × 120 cm','Do sufitu','Do kupienia',0,'','Zostaw dostęp do TM/TT.',18)
)
update public.items i set
  name = s.name, room = s.room, dimensions = s.dimensions, height = s.height,
  status = s.status, price = s.price, link = coalesce(s.link, ''), notes = s.notes,
  category = 'Wyposażenie', sort_order = s.sort_order, updated_at = now()
from inventory_seed s
where lower(i.name) = lower(s.name)
   or (s.name = 'Szafka w łazience' and lower(i.name) = lower('Szafka łazienkowa'));

with inventory_seed(name, room, dimensions, height, status, price, link, notes, sort_order) as (
  values
('Łóżko','Sypialnia','200 × 140 cm (wymiar zewnętrzny na rzucie)','45–55 cm','Do kupienia',0,'','Wezgłowiem do ścianki TV; 52 cm od ściany przy stopach. Materac 140 × 200 cm daje ramę ok. 210 × 150 cm — zmierz przed zakupem.',1),
('Szafki nocne (2 szt.)','Sypialnia','40 × 40 cm','45–55 cm','Do kupienia',0,'','Po obu stronach wezgłowia.',2),
('Ścianka działowa','Między łóżkiem a salonem','10 × 140 cm','Do ustalenia','Do kupienia',0,'','Lokalizacja: między sypialnią a salonem.',3),
('Szafka / zabudowa TV','Salon – na ściance od strony sofy','38 × 140 cm','40–50 cm','Do kupienia',0,'','Na ściance działowej, od strony sofy.',4),
('Sofa 2-os.','Salon – prawa ściana','85 × 175 cm','80–85 cm','Do kupienia',0,'','Lokalizacja: prawa ściana salonu.',5),
('Stolik kawowy','Salon – przed sofą','60 × 60 cm','40–45 cm','Do kupienia',0,'','Przed sofą.',6),
('Szafa','Lewa ściana, przy łazience','150 × 60 cm','Do sufitu','Do kupienia',0,'','Drzwi przesuwne.',7),
('Lada','Kuchnia – od prawej ściany','160 × 60 cm','ok. 90 cm','Do kupienia',0,'','Przy kuchni, od prawej ściany.',8),
('Hokery (2 szt.)','Kuchnia – przy ladzie od strony salonu','średnica ok. 37 cm','siedzisko ok. 65 cm','Do kupienia',0,'','Przy ladzie od strony salonu.',9),
('Zmywarka','Kuchnia – prawy ciąg pod blatem','60 × 60 cm','82–87 cm','Do kupienia',0,'','Prawy ciąg kuchni, pod blatem.',10),
('Moduł zlewu','Kuchnia – prawy ciąg','60 × 60 cm','ok. 90 cm','Do kupienia',0,'','Prawy ciąg kuchni.',11),
('Moduł płyty / piekarnika','Kuchnia – dolny ciąg','60 × 60 cm','ok. 90 cm','Do kupienia',0,'','Dolny ciąg kuchni.',12),
('Lodówka (wnęka)','Przy holu','60 × 60 cm','Według modelu','Do kupienia',0,'','Sprawdź wnękę na miejscu.',13),
('Prysznic','Łazienka – pod ścianą szafy','140 × 90 cm','—','Do kupienia',0,'','Lokalizacja: łazienka, pod ścianą szafy.',14),
('Umywalka','Łazienka – lewa ściana','58 × 42 cm','ok. 85 cm','Do kupienia',0,'','Lokalizacja: lewa ściana łazienki.',15),
('Szafka w łazience','Pod umywalką, lewa ściana','60 × 45 cm','Do ustalenia','Do kupienia',0,'','Pod umywalką.',16),
('WC','Łazienka – dół','50 × 75 cm','—','Do kupienia',0,'','Lokalizacja: dół łazienki.',17),
('Zabudowa w holu','Hol – przy wejściu, TM/TT','60 × 120 cm','Do sufitu','Do kupienia',0,'','Zostaw dostęp do TM/TT.',18)
)
insert into public.items (name, room, dimensions, height, status, price, link, notes, category, sort_order)
select s.name, s.room, s.dimensions, s.height, s.status, s.price, coalesce(s.link, ''), s.notes, 'Wyposażenie', s.sort_order
from inventory_seed s
where not exists (
  select 1 from public.items i
  where lower(i.name) = lower(s.name)
     or (s.name = 'Szafka w łazience' and lower(i.name) = lower('Szafka łazienkowa'))
);


-- Synchronizacja 78 pozycji z arkusza lista_zakupow_B3M07_mid_century.xlsx
-- 47 adresów URL odzyskano z hiperłączy osadzonych w komórkach XLSX.
-- Dwie dodatkowe lampy (920 zł) pozostają opcjonalne i nie wchodzą do sumy bazowej.
insert into public.shopping_items
(source_key, source_group, category, name, room, quantity, unit, unit_price, price, purchase_min, package_size, package_count, price_source, vendor, style, link, notes, include_in_budget, sort_order)
values
('mat-001', 'Materiały', 'Ściany i sufity', 'Grunt głęboko penetrujący Ceresit CT17 (ściany + sufity)', 'Ogólne', 15, 'l', 11.2, 168, 12.2244, 5, 3, 'CT17 5 l = 55,98 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/grunt-budowlany-ct17-5-l-ceresit-45668014.html', 'Wiadro 5 l.', TRUE, 1),
('mat-002', 'Materiały', 'Ściany i sufity', 'Farba do ścian – Dulux Kolory Świata „beżowy pled” (beż)', 'Ogólne', 12.5, 'l', 28, 350, 12.192, 2.5, 5, 'beżowy pled 2,5 l = 69,99 zł', 'OBI', NULL, 'https://www.obi.pl/p/5758990/farba-dulux-kolory-swiata-bezowy-pled-2-5-l', 'Główny kolor ścian (ok. 60% palety). Puszka 2,5 l. Zrób próbkę na ścianie.', TRUE, 2),
('mat-003', 'Materiały', 'Ściany i sufity', 'Farba – ściana akcentowa, Dulux EasyCare „leśna zieleń” (zieleń leśna)', 'Ogólne', 2.5, 'l', 36, 90, 1.46, 2.5, 1, 'szacunek (EasyCare 2,5 l w OBI)', '–', NULL, NULL, 'Ciemne kolory często wymagają 3 warstw. Nazwa produktu do wyszukania w OBI.', TRUE, 3),
('mat-004', 'Materiały', 'Ściany i sufity', 'Farba do sufitów Dulux Idealny sufit', 'Ogólne', 9, 'l', 28.33, 254.97, 6.722, 9, 1, 'Idealny sufit 9 l = 255 zł', 'OBI', NULL, 'https://www.obi.pl/p/3145661/farba-dulux-idealny-sufit-biala-9-l', 'Pokój, hol i łazienka. Taniej: Dulux Crystal White 9 l = 94,99 zł (Leroy Merlin).', TRUE, 4),
('mat-005', 'Materiały', 'Podłoga', 'Panele laminowane AC5 8 mm Artens Orebro (ciemne drewno)', 'Ogólne', 31.84, 'm²', 46.99, 1496.1616, 30.723, 1.99, 16, 'Orebro 46,99 zł/m² (93,65 zł/opak.)', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/panele-podlogowe-laminowane-wodoodporne-ac5-8-mm-artens-orebro-naturalne-drewno-87909665.html', 'Grupa kolorów „ciemne drewno”. Paczka ok. 1,99 m².', TRUE, 5),
('mat-006', 'Materiały', 'Podłoga', 'Podkład pod panele (3 mm)', 'Ogólne', 30, 'm²', 7.49, 224.7, 27.93, 10, 3, 'podkład 74,90 zł/opak. 10 m² (Leroy Merlin)', '–', NULL, NULL, 'Przy ogrzewaniu podłogowym użyj podkładu z folią.', TRUE, 6),
('mat-007', 'Materiały', 'Podłoga', 'Listwy przypodłogowe (ciemne drewno lub w kolorze ścian)', 'Ogólne', 26.4, 'm', 14, 369.6, 24.376, 2.4, 11, 'szacunek', '–', NULL, NULL, 'Listwa 2,4 m. Bez kuchni i otworów drzwiowych.', TRUE, 7),
('mat-008', 'Materiały', 'Podłoga', 'Akcesoria do paneli (progi, kliny, narożniki)', 'Ogólne', 1, 'kpl.', 150, 150, 1, 1, 1, 'szacunek', '–', NULL, NULL, NULL, TRUE, 8),
('mat-009', 'Materiały', 'Łazienka – płytki i chemia', 'Gres podłogowy 60×60 Parma Bianco Carving (mat)', 'Łazienka', 4.32, 'm²', 99.99, 431.9568, 4.158, 1.44, 3, 'Parma Bianco Carving 60×60 = 99,99 zł/m²', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/gres-szkliwiony-parma-bianco-carving-60x60-egen-89733964.html', 'Sprawdź klasę antypoślizgową (R10 lub wyższa) na podłogę prysznica.', TRUE, 9),
('mat-010', 'Materiały', 'Łazienka – płytki i chemia', 'Gres ścienny 60×120 Marmo Travertino (beż, mat)', 'Łazienka', 23.04, 'm²', 139, 3202.56, 22.2706, 1.44, 16, 'Marmo Travertino 60×120 = 139 zł/m²', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/gres-szkliwiony-marmo-travertino-60x120-prime-ceramics-96182772.html', 'Ciepły beż pod mosiądz i zieleń. Taniej: Dover Beige 60×60 ok. 72 zł/m² (Leroy Merlin).', TRUE, 10),
('mat-011', 'Materiały', 'Łazienka – płytki i chemia', 'Klej żelowy wysokoelastyczny Atlas Geoflex', 'Łazienka', 112.5, 'kg', 2.09, 235.125, 96.104, 22.5, 5, 'Geoflex 22,5 kg = 46,97 zł', 'OBI', NULL, 'https://www.obi.pl/p/2678241/atlas-geoflex-klej-zelowy-wysokoelastyczny-do-plytek-i-gresu-22-5-kg', 'Worek 22,5 kg. Na płytki do 70×70 cm; przy 60×120 dokup klej do dużych formatów.', TRUE, 11),
('mat-012', 'Materiały', 'Łazienka – płytki i chemia', 'Fuga elastyczna (beż)', 'Łazienka', 10, 'kg', 14, 140, 9.6104, 5, 2, 'szacunek', '–', NULL, NULL, 'Opakowanie 5 kg.', TRUE, 12),
('mat-013', 'Materiały', 'Łazienka – płytki i chemia', 'Hydroizolacja (folia w płynie)', 'Łazienka', 15, 'kg', 16, 240, 14.6536, 15, 1, 'szacunek', 'Henkel (karta)', NULL, 'https://datasheets.tdx.henkel.com/CERESIT-CL-51-pl_PL.pdf', 'Przy odpływie liniowym producent zaleca Ceresit CL 50. Cena szacunkowa.', TRUE, 13),
('mat-014', 'Materiały', 'Łazienka – płytki i chemia', 'Taśma uszczelniająca', 'Łazienka', 20, 'm', 6, 120, 15, 10, 2, 'szacunek', '–', NULL, NULL, 'Rolka 10 m.', TRUE, 14),
('mat-015', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Zestaw WC podwieszane Cersanit Cromo (biały)', 'Łazienka', 1, 'szt.', 899, 899, 1, 1, 1, 'Cromo chrom = 899 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/zestaw-podtynkowy-wc-cromo-chrom-cersanit-88624293.html', 'Biała ceramika – neutralna baza dla mosiądzu.', TRUE, 15),
('mat-016', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Kabina walk-in Sensea Studio 120×200 (czarny profil)', 'Łazienka', 1, 'szt.', 999, 999, 1, 1, 1, 'Studio 120×200 = 999 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/kabina-walk-in-studio-120x200-transparentna-profil-czarny-sensea-89805292.html', 'Czarny profil pasuje do czarnej armatury prysznicowej.', TRUE, 16),
('mat-017', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Odpływ liniowy z rusztem 80 cm (czarny lub mosiądz)', 'Łazienka', 1, 'szt.', 450, 450, 1, 1, 1, 'szacunek', '–', NULL, NULL, 'Ceny od kilkuset do ponad 1 000 zł (e-katalog).', TRUE, 17),
('mat-018', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Zestaw prysznicowy podtynkowy AQG META (czarny mat, mosiądz)', 'Łazienka', 1, 'kpl.', 950, 950, 1, 1, 1, 'szacunek (wersja chrom = 899 zł)', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/zestaw-prysznicowy-podtynkowy-meta-czarny-87097817.html', 'Złotego zestawu nie znalazłem; czerń spina się z profilem kabiny.', TRUE, 18),
('mat-019', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Szafka z umywalką 60 cm Cersanit Tirso (biała)', 'Łazienka', 1, 'szt.', 849, 849, 1, 1, 1, 'Tirso 60 = 849 zł', 'OBI', NULL, 'https://www.obi.pl/p/7169642/cersanit-zestaw-tirso-szafka-umywalka-60-bialy', 'Tirso jest też w wersji kaszmir (beż).', TRUE, 19),
('mat-020', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Bateria umywalkowa wysoka złota Alto Valvex + syfon', 'Łazienka', 1, 'kpl.', 399, 399, 1, 1, 1, 'Alto Valvex 359 zł (promocja) + syfon ok. 40 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/bateria-umywalkowa-wysoka-zlota-27-cm-alto-valvex-89256743.html', 'Cena 359 zł była w promocji – sprawdź aktualną.', TRUE, 20),
('mat-021', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Lustro okrągłe w mosiężnej ramie', 'Łazienka', 1, 'szt.', 250, 250, 1, 1, 1, 'szacunek', '–', NULL, NULL, NULL, TRUE, 21),
('mat-022', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Akcesoria łazienkowe w mosiądzu (wieszaki, półka, uchwyty)', 'Łazienka', 1, 'kpl.', 300, 300, 1, 1, 1, 'szacunek', '–', NULL, NULL, NULL, TRUE, 22),
('mat-023', 'Materiały', 'Łazienka – wyposażenie i drzwi', 'Drzwi łazienkowe 80 Artens Mondo + ościeżnica regulowana', 'Łazienka', 1, 'kpl.', 850, 850, 1, 1, 1, 'Skrzydło 449-499 zł (Leroy Merlin); ościeżnica – szacunek', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/drzwi-wewnetrzne-80-prawe-lazienkowe-pelne-artens-mondo-kaszmir-z-podcieciem-wentylacyjnym-96768037.html', 'Kolor kaszmir (beż).', TRUE, 23),
('mat-024', 'Materiały', 'Narzędzia i drobiazgi', 'Narzędzia i drobiazgi (silikony, taśmy, wałki, worki, sprzęt)', 'Ogólne', 1, 'kpl.', 2000, 2000, 1, 1, 1, 'szacunek', '–', NULL, NULL, 'Zmniejsz, jeśli masz już narzędzia.', TRUE, 24),
('kit-001', 'Kuchnia i AGD', 'Kuchnia', 'Szafki dolne IKEA Metod + front HAVSTORP ciemnozielony 60x80 (art. 805.683.81)', 'Kuchnia', 4.5, 'mb', 1100, 4950, NULL, NULL, NULL, 'Front HAVSTORP deep green 60x80 – potwierdzony numer artykułu 805.683.81. Link prowadzi do wersji IKEA (Maroko), bo nie znalazłem bezpośredniego linku do ikea.pl; w polskim sklepie wyszukaj ten numer artykułu lub nazwę „HAVSTORP ciemnozielony”. Cena za mb to nadal szacunek – front + korpus Metod osobno.', 'IKEA', NULL, 'https://www.ikea.com/ma/en/p/havstorp-door-deep-green-80568381/', 'Alternatywa w Leroy Merlin: Delinia iD Vienne „oliwkowy” (zielonoszary). Cena za mb jak dla Delinia iD z szufladami.', TRUE, 25),
('kit-002', 'Kuchnia i AGD', 'Kuchnia', 'Szafki górne Delinia iD Vienne „len” (beż)', 'Kuchnia', 2.5, 'mb', 700, 1750, NULL, NULL, NULL, 'Vienne len, szafka okapowa 60 cm – cena wg Delinia Tokyo 404,99 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/szafka-kuchenna-wiszaca-okapowa-kompletna-vienne-60-cm-len-delinia-id-85589806.html', 'Jasny beż odciąża zieleń. Ustaw 0, jeśli nie chcesz szafek górnych.', TRUE, 26),
('kit-003', 'Kuchnia i AGD', 'Kuchnia', 'Blat laminowany ciemne drewno (orzech) 38 mm', 'Kuchnia', 4.7, 'mb', 300, 1410, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Nawis lady ok. 20 cm od strony stołków.', TRUE, 27),
('kit-004', 'Kuchnia i AGD', 'Kuchnia', 'Fartuch między szafkami (beżowe płytki lub panel)', 'Kuchnia', 1, 'kpl.', 300, 300, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, NULL, TRUE, 28),
('kit-005', 'Kuchnia i AGD', 'Kuchnia', 'Zlewozmywak granitowy czarny Kuchinox Hack 76 cm (z baterią w zestawie)', 'Kuchnia', 1, 'kpl.', 389, 389, NULL, NULL, NULL, 'Hack czarny 76 cm z baterią = 389 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/zlewozmywak-granitowy-hack-czarny-76-cm-z-bateria-elastyczna-kuchinox-93037768.html', 'Bateria z zestawu zostaje zapasowa, bo wybrałem mosiężną (niżej).', TRUE, 29),
('kit-006', 'Kuchnia i AGD', 'Kuchnia', 'Bateria kuchenna złota, wysoka, obrotowa 360° (mosiądz)', 'Kuchnia', 1, 'szt.', 256.49, 256.49, NULL, NULL, NULL, 'szacunek z oferty Leroy Merlin: 256,49 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/bateria-zlewozmywakowa-z-podwojna-biala-ceramiczna-raczka-obrotowa-wylewka-360-z-gesia-szyjka-bateria-jednootworowa-blyszczace-zloto-98380078.html', 'Sprzedawca zewnętrzny, dostawa do 13 dni roboczych. Białe ceramiczne rączki.', TRUE, 30),
('kit-007', 'Kuchnia i AGD', 'Kuchnia', 'Uchwyty meblowe mosiężne (szczotkowany mosiądz)', 'Kuchnia', 14, 'szt.', 25, 350, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Ok. 10 szuflad/drzwi dolnych i 4 górnych.', TRUE, 31),
('kit-008', 'Kuchnia i AGD', 'Kuchnia', 'Front zmywarki HAVSTORP ciemnozielony (zmywarka za frontem)', 'Kuchnia', 1, 'szt.', 180, 180, NULL, NULL, NULL, 'Ten sam front HAVSTORP deep green, mniejszy rozmiar dobierz do frontu zmywarki (zwykle 60x80 lub 60x60 - sprawdź wymiar Twojej zabudowy).', 'IKEA', NULL, 'https://www.ikea.com/ma/en/p/havstorp-door-deep-green-80568381/', 'Zmywarka zintegrowana znika za zielonym frontem.', TRUE, 32),
('kit-009', 'Kuchnia i AGD', 'Kuchnia', 'Akcesoria kuchenne (wkłady na sztućce, kosz na śmieci)', 'Kuchnia', 1, 'kpl.', 300, 300, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, NULL, TRUE, 33),
('kit-010', 'Kuchnia i AGD', 'AGD', 'Lodówka retro Ravanson LKK-250RC, kremowa (beż), 184 cm', 'Kuchnia', 1, 'szt.', 1999, 1999, NULL, NULL, NULL, 'LKK-250RC = 1 999 zł (kod), najniższa cena 1 894,97 zł', 'Media Expert', NULL, 'https://www.mediaexpert.pl/agd/lodowki-i-zamrazarki/lodowki/lodowka-ravanson-lkk-250rc-retro-184-3cm-kremowa', 'Wymiary 54,5 × 58,5 cm, z ręcznym odszranianiem. Premium: Smeg FAB28RCR6 kremowy 6 797 zł (smeg.com/pl).', TRUE, 34),
('kit-011', 'Kuchnia i AGD', 'AGD', 'Pralka 8 kg, wąska (46 cm) Gorenje WNHAI84APS/PL, biała', 'Łazienka', 1, 'szt.', 1399, 1399, NULL, NULL, NULL, 'WNHAI84APS/PL = 1 399 zł', 'MediaMarkt', NULL, 'https://mediamarkt.pl/pl/product/_pralka-gorenje-wnhai84apspl-8kg-1400-obr-slim-aqua-jetwash-bialy-1493462.html', 'W łazience biel przy beżowych płytkach wygląda spokojnie.', TRUE, 35),
('kit-012', 'Kuchnia i AGD', 'AGD', 'Suszarka z pompą ciepła 8 kg, głębokość 47 cm Beko BM3T3820W Slim', 'Łazienka', 1, 'szt.', 2300, 2300, NULL, NULL, NULL, 'cena wg e-katalog dla Beko BM3T 38230: ok. 2 265-2 549 zł', 'Media Expert', NULL, 'https://www.mediaexpert.pl/agd/pralki-i-suszarki/suszarki/suszarka-beko-b300-bm3t3820w-z-pompa-ciepla', 'Wąski model (47 cm). Do ustawienia na pralce potrzebny zestaw łączący.', TRUE, 36),
('kit-013', 'Kuchnia i AGD', 'AGD', 'Zmywarka do zabudowy 60 cm Bosch SMV46KX55E (za zielonym frontem)', 'Kuchnia', 1, 'szt.', 1999, 1999, NULL, NULL, NULL, 'SMV46KX55E ok. 1 746-1 999 zł', 'e-katalog', NULL, 'https://e-katalog.pl/BOSCH-SMV-46KX55E.htm', 'Link do porównywarki cen.', TRUE, 37),
('kit-014', 'Kuchnia i AGD', 'AGD', 'Płyta indukcyjna 60 cm Electrolux EIV63443CT, czarny mat', 'Kuchnia', 1, 'szt.', 1999, 1999, NULL, NULL, NULL, 'EIV63443CT = 1 999 zł (promocja -20%)', 'MediaMarkt', NULL, 'https://mediamarkt.pl/pl/product/_plyta-indukcyjna-do-zabudowy-electrolux-eiv63443ct-czarny-mat-1494260.html', 'Czarny mat pasuje do ciemnego drewna i mosiądzu.', TRUE, 38),
('kit-015', 'Kuchnia i AGD', 'AGD', 'Piekarnik do zabudowy Bosch HBA554EB0, czarny', 'Kuchnia', 1, 'szt.', 1700, 1700, NULL, NULL, NULL, 'HBA554EB0 = 1 699,99 zł', 'Media Expert', NULL, 'https://www.mediaexpert.pl/p/985751', 'Najniższa cena z 30 dni ok. 1 450 zł.', TRUE, 39),
('kit-016', 'Kuchnia i AGD', 'AGD', 'Okap zintegrowany 54 cm, 700 m³/h Electrolux LFG716W (ukryty w szafce)', 'Kuchnia', 1, 'szt.', 1579, 1579, NULL, NULL, NULL, 'LFG716W = 1 579 zł', 'MediaMarkt', NULL, 'https://mediamarkt.pl/pl/product/_okap-electrolux-lfg716w-seria-700-1436597.html', 'Okap zintegrowany jest schowany pod szafką, więc jego kolor nie ma znaczenia.', TRUE, 40),
('kit-017', 'Kuchnia i AGD', 'AGD', 'Kanał okapu (rura, kolana, zawór zwrotny, taśmy)', 'Kuchnia', 1, 'kpl.', 250, 250, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, NULL, TRUE, 41),
('kit-018', 'Kuchnia i AGD', 'AGD', 'Zestaw do ustawienia suszarki na pralce', 'Kuchnia', 1, 'szt.', 200, 200, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Najlepiej tej samej marki co urządzenia.', TRUE, 42),
('kit-019', 'Kuchnia i AGD', 'AGD', 'Węże, zawory, uszczelki', 'Kuchnia', 1, 'kpl.', 50, 50, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, NULL, TRUE, 43),
('elec-001', 'Elektryka', 'Elektryka – oświetlenie', 'Lampa wisząca Inspire Clarissa, mosiądz + bursztynowe szkło – sypialnia (2 obwody: i, h)', 'Sypialnia', 1, 'szt.', 229, 229, NULL, NULL, NULL, 'Clarissa = 229 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/lampa-wiszaca-clarissa-zlota-e27-inspire-93040933.html', 'Klosz 18 cm, żarówka E27 osobno. Więcej lamp w stylu mid-century: selsey.pl/collections/lampy-wiszace i sklum.com/pl/523-kup-oswietlenie.', TRUE, 44),
('elec-002', 'Elektryka', 'Elektryka – oświetlenie', 'Lampa sufitowa Alfa Lanti, czarno-złota, 6 ramion (Sputnik) – salon (2 obwody: c, b)', 'Salon', 1, 'szt.', 299, 299, NULL, NULL, NULL, 'Lanti = 299 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/lampa-sufitowa-wiszaca-lanti-czarno-zlota-6xe27x15w-nowoczesna-wym-26-x-55-x-55-cm-metal-alfa-84234171.html', 'Sześć ramion na dwa obwody; żarówki E27 osobno. Klimat lat 60.', TRUE, 45),
('elec-003', 'Elektryka', 'Elektryka – oświetlenie', 'Lampa wisząca Inspire Dipsy, szkło i złoto – aneks kuchenny (d)', 'Instalacje', 1, 'szt.', 139, 139, NULL, NULL, NULL, 'Dipsy = 139 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/lampa-wiszaca-dipsy-szklo-e27-szer-14-cm-inspire-85611038.html', 'Nad ladą. Dla trzech lamp w rzędzie wyjście musi być rozdzielone.', TRUE, 46),
('elec-004', 'Elektryka', 'Elektryka – oświetlenie', 'Lampa wisząca Inspire Dipsy, szkło i złoto – hol (a)', 'Hol', 1, 'szt.', 139, 139, NULL, NULL, NULL, 'Dipsy = 139 zł', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/lampa-wiszaca-dipsy-szklo-e27-szer-14-cm-inspire-85611038.html', NULL, TRUE, 47),
('elec-005', 'Elektryka', 'Elektryka – oświetlenie', 'Plafon LED IP44 Inspire Lano, czarny – łazienka (n)', 'Łazienka', 1, 'szt.', 99, 99, NULL, NULL, NULL, 'Inspire Lano IP44 = 99 zł (Leroy Merlin)', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/plafon-lano-czarna-ip44-led-inspire-91242437.html', 'Klasa IP44.', TRUE, 48),
('elec-006', 'Elektryka', 'Elektryka – oświetlenie', 'Kinkiet IP44 nad umywalką, mosiądz (o)', 'Instalacje', 1, 'szt.', 150, 150, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Wypust na wysokości 180 cm (oznaczenie h=180).', TRUE, 49),
('elec-007', 'Elektryka', 'Elektryka – oświetlenie', 'Plafon LED IP44 Inspire Lano, czarny – balkon (z)', 'Balkon', 1, 'szt.', 99, 99, NULL, NULL, NULL, 'Inspire Lano IP44 = 99 zł (Leroy Merlin)', 'Leroy Merlin', NULL, 'https://www.leroymerlin.pl/produkty/plafon-lano-czarna-ip44-led-inspire-91242437.html', 'Sterowana łącznikiem przy drzwiach balkonowych.', TRUE, 50),
('elec-008', 'Elektryka', 'Elektryka – oświetlenie', 'Oświetlenie podszafkowe LED – kuchnia (e)', 'Kuchnia', 1, 'szt.', 120, 120, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Ciepła barwa 2700-3000 K.', TRUE, 51),
('elec-009', 'Elektryka', 'Elektryka – oświetlenie', 'Wentylator łazienkowy (s)', 'Łazienka', 1, 'szt.', 150, 150, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, NULL, TRUE, 52),
('elec-010', 'Elektryka', 'Elektryka – osprzęt', 'Łącznik pojedynczy (hol, balkon) – mechanizm w kolorze kremowym', 'Hol', 2, 'szt.', 45, 90, NULL, NULL, NULL, 'szacunek (Legrand Valena Life ok. 55-70 zł/szt., tańsze serie 25-35 zł)', '–', NULL, NULL, NULL, TRUE, 53),
('elec-011', 'Elektryka', 'Elektryka – osprzęt', 'Łącznik pojedynczy IP44 (łazienka)', 'Łazienka', 1, 'szt.', 45, 45, NULL, NULL, NULL, 'szacunek (Legrand Valena Life ok. 55-70 zł/szt., tańsze serie 25-35 zł)', '–', NULL, NULL, NULL, TRUE, 54),
('elec-012', 'Elektryka', 'Elektryka – osprzęt', 'Łącznik świecznikowy', 'Sypialnia', 4, 'szt.', 45, 180, NULL, NULL, NULL, 'szacunek (Legrand Valena Life ok. 55-70 zł/szt., tańsze serie 25-35 zł)', '–', NULL, NULL, 'Sypialnia (h/i), salon (c/b), aneks (e/d), łazienka przy drzwiach (n/s).', TRUE, 55),
('elec-013', 'Elektryka', 'Elektryka – osprzęt', 'Gniazdo 230 V pojedyncze', 'Sypialnia', 10, 'szt.', 45, 450, NULL, NULL, NULL, 'szacunek (Legrand Valena Life ok. 55-70 zł/szt., tańsze serie 25-35 zł)', '–', NULL, NULL, 'Sypialnia 2, ściana TV 1, prawa ściana 2, kuchnia 4, hol 1.', TRUE, 56),
('elec-014', 'Elektryka', 'Elektryka – osprzęt', 'Gniazdo 230 V IP44', 'Kuchnia', 4, 'szt.', 45, 180, NULL, NULL, NULL, 'szacunek (Legrand Valena Life ok. 55-70 zł/szt., tańsze serie 25-35 zł)', '–', NULL, NULL, 'Łazienka 2, kuchnia 2. Ilość ±1.', TRUE, 57),
('elec-015', 'Elektryka', 'Elektryka – osprzęt', 'Gniazdo zewnętrzne IP44 – balkon', 'Balkon', 1, 'szt.', 45, 45, NULL, NULL, NULL, 'szacunek (Legrand Valena Life ok. 55-70 zł/szt., tańsze serie 25-35 zł)', '–', NULL, NULL, NULL, TRUE, 58),
('elec-016', 'Elektryka', 'Elektryka – osprzęt', 'Gniazdo antenowe RTV', 'Instalacje', 1, 'szt.', 30, 30, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Ściana TV.', TRUE, 59),
('elec-017', 'Elektryka', 'Elektryka – osprzęt', 'Gniazdo 2×RJ45', 'Instalacje', 1, 'szt.', 60, 60, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Ściana TV.', TRUE, 60),
('elec-018', 'Elektryka', 'Elektryka – osprzęt', 'Ramki Simon 54 Nature (ciemne drewno lub mosiądz) – punkty w salonie, sypialni, kuchni', 'Sypialnia', 8, 'szt.', 110, 880, NULL, NULL, NULL, 'Simon 54 Nature: ramka 2-krotna od 106 zł, 3-krotna od 132 zł', 'e-katalog', NULL, 'https://e-katalog.pl/SIMON-54-NATURE-DRN2-74.htm', 'Wybierz wykończenie drewno ciemne lub metal w mosiądzu. Ilość i cena to średnia dla ramek 1-3-krotnych.', TRUE, 61),
('elec-019', 'Elektryka', 'Elektryka – osprzęt', 'Ramki standardowe (hol, łazienka, balkon)', 'Hol', 12, 'szt.', 10, 120, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Kremowe lub beżowe.', TRUE, 62),
('elec-020', 'Elektryka', 'Elektryka – osprzęt', 'Czujka dymu', 'Instalacje', 1, 'szt.', 90, 90, NULL, NULL, NULL, 'szacunek', '–', NULL, NULL, 'Zapytaj dewelopera, czy jest w standardzie.', TRUE, 63),
('furn-001', 'Meble i RTV', 'Meble', 'Sofa rozkładana 2-osobowa Kyoto, sztruks Verde Army (zieleń) – SKLUM', 'Salon', 1, 'szt.', 1419.95, 1419.95, NULL, NULL, NULL, 'Sklum Kyoto Verde Army = 1 419,95 zł (Special Price; cena regularna 2 579,95 zł)', 'SKLUM', 'zieleń leśna (Verde Army), sztruks', 'https://www.sklum.com/pl/kup-sofy-rozkladane/226574-sofa-cama-de-2-plazas-en-pana-envasado-al-vacio-kyoto.html', 'Pakowana próżniowo, z funkcją spania (goście). Droższa wersja: Paoly 2 219,95 zł. Poprzednia opcja: Beliani (Kaufland) 1 289,99 zł. Cena Special Price może wygasnąć.', TRUE, 64),
('furn-002', 'Meble i RTV', 'Meble', 'Rama łóżka 160×200, sosna „woskowy brąz” (vidaXL)', 'Sypialnia', 1, 'szt.', 727.3, 727.3, NULL, NULL, NULL, 'vidaXL = 727,30 zł', 'Leroy Merlin', 'ciemne drewno', 'https://www.leroymerlin.pl/produkty/ramka-lozka-woskowy-braz-160-x-200-cm-lite-drewno-sosnowe-vidaxl-96966336.html', 'Sprawdź, czy w komplecie są listwy stelaża. Alternatywy z ciemnym drewnem: selsey.pl/collections/lozka-drewniane oraz sklum.com/pl/12230-kup-lozka.', TRUE, 65),
('furn-003', 'Meble i RTV', 'Meble', 'Materac 160×200', 'Sypialnia', 1, 'szt.', 1000, 1000, NULL, NULL, NULL, 'szacunek; wybór materacy w kolekcji Selsey', 'Selsey (kolekcja)', 'beżowy pokrowiec', 'https://selsey.pl/collections/materace', NULL, TRUE, 66),
('furn-004', 'Meble i RTV', 'Meble', 'Szafki nocne, ciemne drewno, nóżki (2 szt.)', 'Sypialnia', 2, 'szt.', 180, 360, NULL, NULL, NULL, 'szacunek; wybór w kolekcji Selsey', 'Selsey (kolekcja)', 'orzech', 'https://selsey.pl/collections/szafki-i-stoliki-nocne', 'Niskie, pod oknem z otwieranym skrzydłem.', TRUE, 67),
('furn-005', 'Meble i RTV', 'Meble', 'Szafa w niszy 1,46 × 0,58 m (drzwi przesuwne, ciemne drewno lub zieleń)', 'Całe mieszkanie', 1, 'szt.', 1800, 1800, NULL, NULL, NULL, 'szacunek; szafy przesuwne w kolekcji Selsey', 'Selsey (kolekcja)', 'ciemne drewno lub zieleń', 'https://selsey.pl/collections/szafy-przesuwne', 'Najpierw potwierdź u dewelopera, co to za nisza.', TRUE, 68),
('furn-006', 'Meble i RTV', 'Meble', 'Szafka RTV wisząca Thogize 160 cm, orzech – Selsey', 'Salon', 1, 'szt.', 1099, 1099, NULL, NULL, NULL, 'Selsey Thogize 160 cm = 1 099 zł (chwilowo niedostępna)', 'Selsey', 'orzech', 'https://selsey.pl/products/szafka-rtv-thogize-160-cm-wiszaca-orzech', 'Szerokość 160 × głębokość 45 × wysokość 35 cm, więc szersza niż ścianka 1,40 m. Węższe modele: selsey.pl/collections/szafki-rtv. Inne orzechowe: Bisira 200 cm i Mirrgo 200 cm (selsey.pl/products/szafka-rtv-bisira-200-cm-orzech).', TRUE, 69),
('furn-007', 'Meble i RTV', 'Meble', 'Stolik kawowy okrągły Vivially 80 cm, orzech – Selsey', 'Salon', 1, 'szt.', 300, 300, NULL, NULL, NULL, 'cena szacunkowa (sprawdź w sklepie Selsey)', 'Selsey', 'orzech', 'https://selsey.pl/p/160009/stolik-kawowy-okragly-vivially-srednica-80-cm-orzech', 'Średnica 80 cm to dużo przy sofie 0,37 m od stolika; mniejsze: Preffines 85 cm (selsey.pl/p/151312/stolik-kawowy-preffines-okragly-85-cm-orzech-wisconsin) lub kolekcja selsey.pl/collections/stoliki-kawowe.', TRUE, 70),
('furn-008', 'Meble i RTV', 'Tekstylia i dodatki', 'Dywan beżowy 160×230 (wełniany wygląd)', 'Całe mieszkanie', 1, 'szt.', 500, 500, NULL, NULL, NULL, 'szacunek; dywany w kolekcji Selsey', 'Selsey (kolekcja)', 'beż', 'https://selsey.pl/collections/dywany', NULL, TRUE, 71),
('furn-009', 'Meble i RTV', 'Tekstylia i dodatki', 'Zasłony lub rolety lniane w beżu (okno + drzwi balkonowe)', 'Całe mieszkanie', 2, 'szt.', 350, 700, NULL, NULL, NULL, 'szacunek; zasłony w kolekcji Selsey', 'Selsey (kolekcja)', 'beż / len', 'https://selsey.pl/collections/zaslony-i-firany', 'Do sypialni rolety zaciemniające (poranne słońce od wschodu).', TRUE, 72),
('furn-010', 'Meble i RTV', 'Tekstylia i dodatki', 'Pled i poduszki w zieleni i mosiądzu', 'Całe mieszkanie', 1, 'szt.', 250, 250, NULL, NULL, NULL, 'szacunek; poduszki i pledy w kolekcji Selsey', 'Selsey (kolekcja)', 'zieleń leśna', 'https://selsey.pl/collections/poduszki-dekoracyjne', NULL, TRUE, 73),
('furn-011', 'Meble i RTV', 'Tekstylia i dodatki', 'Lampki nocne mosiężne (2 szt.)', 'Całe mieszkanie', 2, 'szt.', 120, 240, NULL, NULL, NULL, 'szacunek; lampy stołowe w kolekcji Selsey', 'Selsey (kolekcja)', 'mosiądz', 'https://selsey.pl/collections/lampy-stolowe', 'Do gniazd przy łóżku.', TRUE, 74),
('furn-012', 'Meble i RTV', 'Tekstylia i dodatki', 'Lustro okrągłe, obrazy, dodatki', 'Całe mieszkanie', 1, 'szt.', 300, 300, NULL, NULL, NULL, 'szacunek; lustra w kolekcji Selsey', 'Selsey (kolekcja)', 'mosiądz, drewno', 'https://selsey.pl/collections/lustra', 'Opcjonalnie.', TRUE, 75),
('furn-013', 'Meble i RTV', 'Elektryka – oświetlenie', 'Lampa podłogowa łukowa OMBRAGE, art déco, marmur i mosiądz, H180 cm – statement piece do salonu', 'Salon', 1, 'szt.', 520, 520, NULL, NULL, NULL, 'Vente-unique.co.uk = £109,99 (ok. 520-560 zł po przeliczeniu i cle; ten sam model bywa też na vente-unique.pl – wyszukaj „OMBRAGE”)', 'Vente-unique (UK)', 'mosiądz / marmur biały', 'https://www.vente-unique.co.uk/p/ombrage-large-art-deco-arch-floor-lamp-metal-and-marble-h-180-cm-gold-coloured', 'Wysięgnik 140 cm nad sofę lub fotel. Marmur i mosiądz to mocny akcent w stylu art déco/mid-century. Nie znalazłem bezpośredniego linku na wersji .pl – sprawdź tam tę samą nazwę modelu, cena w PL może się różnić.', FALSE, 76),
('furn-014', 'Meble i RTV', 'Elektryka – oświetlenie', 'Lampa stołowa/podłogowa na trójnogu, drewno + abażur w zieleni leśnej (typu „Lorens”)', 'Salon', 1, 'szt.', 400, 400, NULL, NULL, NULL, 'Model widziany na Vente-Unique pod nazwą „Lorens” (d.45 x h.152 cm) – nie znalazłem działającego linku na vente-unique.pl/.co.uk', '–', 'ciemne drewno + zielony abażur', NULL, 'Idealne połączenie kolorów z Twojej palety w jednym meblu. Poszukaj hasła „Lorens lampa trójnóg zielony abażur” na vente-unique.pl, sklum.com lub selsey.pl/collections/lampy-podlogowe.', FALSE, 77),
('furn-015', 'Meble i RTV', 'Meble', 'Fotel muszelka (shell chair) obity zielonym sztruchem/aksamitem, drewniane nóżki', 'Salon', 1, 'szt.', 900, 900, NULL, NULL, NULL, 'szacunek – forma dostępna m.in. w Sklum i Selsey pod nazwami typu „Shell”, „Avelar”, „Bucaramanga”', 'Sklum (kolekcja)', 'zieleń leśna, drewno', 'https://www.sklum.com/pl/25849-kup-zielone-sofy', 'Fotel w kształcie muszli to klasyczny akcent mid-century „z pazurem” – dobrze wygląda w rogu przy oknie. Link prowadzi do kolekcji zielonych mebli tapicerowanych Sklum; wybierz konkretny model fotela stamtąd.', TRUE, 78)
on conflict (source_key) do update set
  source_group = EXCLUDED.source_group,
  category = EXCLUDED.category,
  name = EXCLUDED.name,
  room = EXCLUDED.room,
  quantity = EXCLUDED.quantity,
  unit = EXCLUDED.unit,
  unit_price = EXCLUDED.unit_price,
  price = EXCLUDED.price,
  purchase_min = EXCLUDED.purchase_min,
  package_size = EXCLUDED.package_size,
  package_count = EXCLUDED.package_count,
  price_source = EXCLUDED.price_source,
  vendor = EXCLUDED.vendor,
  style = EXCLUDED.style,
  link = EXCLUDED.link,
  notes = EXCLUDED.notes,
  include_in_budget = EXCLUDED.include_in_budget,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();




-- Parametry finansowe zgodne z arkuszem; limit użytkownika (50 000 zł) pozostaje bez zmian.
update public.project_settings
set base_estimate = 51969.8134, reserve_rate = 0.1, estimate_with_reserve = 57166.79, updated_at = now()
where id = 1;

-- Realtime dla synchronizacji danych na innych urządzeniach.
do $$
begin
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shopping_items') then
    alter publication supabase_realtime add table public.shopping_items;
  end if;
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items') then
    alter publication supabase_realtime add table public.items;
  end if;
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_settings') then
    alter publication supabase_realtime add table public.project_settings;
  end if;
end $$;

-- NADANIE UPRAWNIEŃ ADMINA (uruchom po utworzeniu konta Auth).
-- Zastąp adres adresem e-mail używanym do logowania:
-- insert into public.profiles (id, is_admin)
-- select id, true from auth.users
-- where lower(email) = lower('TWOJ_EMAIL')
-- on conflict (id) do update set is_admin = true;

-- Kontrola: wynik musi pokazać Twój e-mail i is_admin = true.
-- select u.email, p.is_admin from auth.users u
-- left join public.profiles p on p.id = u.id
-- where lower(u.email) = lower('TWOJ_EMAIL');
