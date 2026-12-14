# Foresteria 2.0

Minimalistyczny panel projektu mieszkania. Publiczny podgląd + prywatna edycja przez Supabase Auth.

## Uruchomienie lokalne
1. Zainstaluj Node.js 20 lub nowszy.
2. W katalogu projektu uruchom `npm install`.
3. Skopiuj `.env.example` do `.env` i wpisz URL projektu Supabase oraz klucz anon/publishable.
4. W Supabase → SQL Editor uruchom cały plik `supabase.sql`.
5. W Supabase → Authentication → Users utwórz użytkownika administratora (wyłącz public signups).
6. Nadaj mu uprawnienia, wykonując w SQL Editor: `insert into public.profiles(id,is_admin) select id,true from auth.users where email='TWOJ_EMAIL';`
7. Uruchom `npm run dev`; produkcyjnie `npm run build`.

## Netlify
- Build command: `npm run build`
- Publish directory: `dist`
- Dodaj zmienne środowiskowe `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY` w Site configuration → Environment variables.
- Wdróż repozytorium z GitHub na Netlify.

## Bezpieczeństwo
Klucz `anon`/publishable może być w aplikacji przeglądarkowej. Nigdy nie umieszczaj `service_role` ani sekretnego klucza Supabase w kodzie frontendu. RLS w `supabase.sql` pozwala każdemu czytać pozycje, ale zapis i usuwanie tylko kontom z `profiles.is_admin = true`. Nie włączaj publicznej rejestracji użytkowników.

## Zakres tej wersji
Gotowe widoki: pulpit, pomieszczenia, zakupy, wyposażenie, inspiracje, finanse, logowanie i edycja pozycji. Wymiary wyposażenia zostały przepisane z przekazanego zestawienia; to wartości orientacyjne, nie pomiar wykonawczy.
