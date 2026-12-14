# Foresteria 2.0 — wersja naprawiona

Panel projektu mieszkania B.3.M.07 w Gdyni Kaczych Bukach. Publiczny podgląd, prywatna edycja administratora, zapis w Supabase i synchronizacja zmian pomiędzy urządzeniami.

## Co jest w projekcie

- Pulpit z limitem budżetu, prognozą kosztów i postępem zakupów.
- Pomieszczenia z filtrowaniem zakupów oraz wymiarów.
- Zakupy: 78 pozycji przeniesionych z arkusza `lista_zakupow_B3M07_mid_century` (Materiał, Kuchnia i AGD, Elektryka, Meble i RTV). Dwie lampy z dodatkowych wierszy w arkuszu są oznaczone jako opcjonalne i wyłączone z podsumowania źródłowego.
- Wyposażenie: 18 pozycji i uwag z PDF `lista_mebli.pdf`.
- Inspiracje: paleta kolorów i dwa przekazane obrazy wnętrza.
- Finanse: kosztorys z Excela, 10% rezerwy, limit 50 000 zł i historyczny szacunek 34 800 zł z wcześniejszej checklisty.
- Widoczne komunikaty błędów logowania, kontroli roli administratora i zapisu do bazy.
- Supabase Auth, RLS i Realtime.

## Pierwsze uruchomienie / aktualizacja istniejącego Supabase

1. Otwórz projekt Supabase `gdzxmfhgmvxkfnsozskb`.
2. Wejdź w **SQL Editor → New query**.
3. Skopiuj i uruchom cały plik `supabase_setup.sql`.
   - Skrypt zachowuje istniejącą tabelę `public.items` z poprzedniej wersji.
   - Tworzy `shopping_items` oraz `project_settings`.
   - Dodaje listę 78 zakupów i polityki dostępu.
   - Rejestruje tabele w Supabase Realtime.
   - Ponowne uruchomienie nie dubluje zakupów (`source_key`).
4. W **Authentication → Users** sprawdź, czy istnieje użytkownik, którym logujesz się do strony. Jeżeli nie — utwórz go. Użytkownik musi mieć potwierdzony adres e-mail; w razie potrzeby oznacz go jako Confirmed.
5. Nadaj temu kontu rolę administratora. W SQL Editor uruchom poniższe zapytanie, zastępując adres dokładnym e-mailem logowania:

```sql
insert into public.profiles (id, is_admin)
select id, true
from auth.users
where lower(email) = lower('TWÓJ_PRAWDZIWY_EMAIL')
on conflict (id)
do update set is_admin = true;
```

**Uwaga:** SQL Editor może zwrócić `Success`, nawet jeśli nie znalazł użytkownika i nie zmienił żadnego wiersza. Po uruchomieniu sprawdź wynik:

```sql
select u.email, p.is_admin
from auth.users u
left join public.profiles p on p.id = u.id
where lower(u.email) = lower('TWÓJ_PRAWDZIWY_EMAIL');
```

Wynik ma zawierać Twój e-mail i `is_admin = true`. Sam komunikat „Success” bez zwróconego wiersza nie potwierdza nadania uprawnień.

Jeżeli logowanie Auth powiedzie się, ale rola nie jest nadana, aplikacja pokaże w oknie logowania gotowy SQL wypełniony e-mailem aktualnie zalogowanego konta. Uruchom go w SQL Editor, wróć na stronę i kliknij **Sprawdź uprawnienia ponownie**. Jeśli formularz zwraca „Nieprawidłowy e-mail lub hasło”, konto/hasło wymaga sprawdzenia w Authentication → Users albo użycia resetowania hasła.

## Netlify

- Build command: `npm run build`
- Publish directory: `dist`
- Base directory: puste / `/`
- Environment variables:
  - `VITE_SUPABASE_URL` = `https://gdzxmfhgmvxkfnsozskb.supabase.co`
  - `VITE_SUPABASE_ANON_KEY` = Twój klucz `sb_publishable_...`

Po zmianie zmiennych środowiskowych wykonaj nowy deploy. Nie wysyłaj pliku `.env` do GitHuba. Klucz `service_role` / `secret` nigdy nie może znaleźć się w aplikacji przeglądarkowej.

## Test logowania i edycji

1. Otwórz stronę i wybierz **Zaloguj**.
2. Jeżeli dane są błędne, komunikat pojawi się w samym oknie logowania.
3. Jeżeli logowanie Auth powiedzie się, ale konto nie ma roli administratora, okno pokaże gotowe zapytanie SQL z e-mailem aktualnie zalogowanego konta.
4. Po uzyskaniu `is_admin = true` pojawi się potwierdzenie administratora, a przy zakupach i wymiarach aktywują się przyciski edycji.
5. Zmiany zapisują się w Supabase. Realtime odświeża dane na innych urządzeniach.

## Dane źródłowe i założenia

- Lokal: B.3.M.07, Gdynia Kacze Buki.
- Powierzchnia użytkowa: 33,61 m²; balkon: 4,14 m².
- Wysokość 2,60 m jest założeniem z arkusza, do zweryfikowania pomiarem.
- Kosztorys z Excela: 51 969,81 zł przed rezerwą; rezerwa 10%; razem 57 166,79 zł.
- Limit projektu ustawiony na 50 000 zł (można zmienić w panelu administratora).
- Starsza checklista HTML: budżet 34 800 zł i plan 32 841 zł — pokazane wyłącznie jako historyczny szacunek.
- Wymiary z PDF są orientacyjne, odczytane z rzutu bez skali; wysokości są propozycjami.
- Kolory: zieleń `#2F4B3A`, beż `#D9C9A8`, orzech `#4B3424`, mosiądz `#B08D57`, czerń `#1F1F1F`.

## Lokalne uruchomienie

```bash
npm install
cp .env.example .env
# wstaw wartości Supabase do .env
npm run dev
```

Test kompilacji:

```bash
npm run build
```
