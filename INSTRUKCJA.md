# Foresteria 2.0 — pulpit zakupów + automatyczne rozpoznawanie ceny

## Nowa funkcja: wklej link → rozpoznaj produkt i cenę

W oknie dodawania/edycji zakupu administrator wkleja jeden adres produktu i klika **„Rozpoznaj produkt i cenę”**. Aplikacja wywołuje funkcję Netlify po stronie serwera (strony sklepów często blokują odczyt bezpośrednio z przeglądarki). Funkcja:

1. pobiera stronę produktu z kontrolą przekierowań i blokadą adresów lokalnych;
2. najpierw sprawdza dane `schema.org/Product` i metadane Open Graph / e-commerce;
3. jeśli cena nie jest jednoznaczna i ustawiono `OPENAI_API_KEY`, przesyła wycinek treści do modelu AI i żąda wyniku w zdefiniowanym schemacie JSON;
4. zwraca nazwę, sklep, cenę i źródło rozpoznania;
5. uzupełnia formularz, ale **nie zapisuje niczego automatycznie** — administrator sprawdza wariant i zatwierdza „Zapisz pozycję”.

Ceny inne niż PLN nie są automatycznie przeliczane. Sklepy wymagające logowania, CAPTCHA, wyboru wariantu lub blokujące automatyczne pobieranie mogą nie zwrócić ceny; wtedy formularz pozostaje edytowalny ręcznie.

## Konfiguracja Netlify

Dotychczasowe zmienne `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY` pozostają bez zmian. Dla niezależnego dostępu funkcji Netlify dodaj też dwie zmienne dostępne dla **Functions**:

- `SUPABASE_URL` — ten sam adres projektu Supabase co `VITE_SUPABASE_URL`.
- `SUPABASE_ANON_KEY` — ten sam publiczny klucz `sb_publishable_...` co `VITE_SUPABASE_ANON_KEY`.

Nie używaj klucza `service_role` ani `secret`. Funkcja sprawdza sesję użytkownika i `profiles.is_admin`; nie zapisuje danych w bazie.

Aby włączyć AI jako zapasową metodę odczytu, dodaj w Netlify → Environment variables:

- `OPENAI_API_KEY` — prywatny klucz API z platformy OpenAI. Wpisz go wyłącznie w Netlify, oznacz jako secret i nigdy nie umieszczaj w GitHubie, `.env` ani kodzie przeglądarki.
- `OPENAI_MODEL` — opcjonalnie; domyślnie `gpt-4o-mini`.

Użycie API OpenAI jest rozliczane oddzielnie od subskrypcji ChatGPT. Bez `OPENAI_API_KEY` działa odczyt danych produktowych ze strukturalnych metadanych stron, ale nie uruchomi się awaryjna analiza LLM.

## Struktura funkcji

- `netlify/functions/product-lookup.mjs` — endpoint serwerowy `/.netlify/functions/product-lookup`.
- `netlify.toml` — wskazuje katalog funkcji `netlify/functions` i bundler esbuild.
- `src/main.jsx` — pojedyncze pole linku, przycisk rozpoznania i uzupełnianie formularza.
- `src/style.css` — style statusów rozpoznawania.

Endpoint wymaga zalogowanej sesji Supabase i roli `is_admin = true`. Nie wykonuje operacji zapisu w bazie. Istniejący schemat Supabase i rekordy nie wymagają migracji dla tej funkcji.

## Dane projektu zachowane

- 78 pozycji zakupowych z dostarczonego skoroszytu.
- 47 hiperłączy produktowych odzyskanych z oryginalnego Excela.
- 18 pozycji wymiarowych.
- 12 kategorii kosztowych.
- Suma bazowa: 51 969,81 zł; rezerwa 10%: 5 196,98 zł; suma z rezerwą: 57 166,79 zł.
- Dwie pozycje opcjonalne za 920 zł są poza sumą bazową.

## Wdrożenie

1. Rozpakuj paczkę i wgraj całą zawartość do głównego katalogu repozytorium GitHub `foresteria-2`, zastępując odpowiednie pliki. Zachowaj folder `netlify/functions`.
2. Nie przesyłaj `.env` ani żadnego klucza OpenAI.
3. Netlify wykona deploy po commicie. Build: `npm run build`, publish: `dist`.
4. Po udanym deploy zaloguj się jako administrator, otwórz Zakupy → Dodaj pozycję, wklej link i kliknij „Rozpoznaj produkt i cenę”.

Nie trzeba uruchamiać nowego SQL. Nie zmieniaj tabel ani rekordów Supabase dla samej funkcji wyszukiwania ceny.
