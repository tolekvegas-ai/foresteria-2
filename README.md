# Foresteria 2.0 — pulpit oparty na oryginalnym arkuszu B.3.M.07

## Zawartość źródłowa

Dane zostały przeniesione z dostarczonego skoroszytu `lista_zakupow_B3M07_mid_century (1).xlsx` oraz listy wymiarów `lista_mebli.pdf`.

- 78 pozycji zakupowych z arkusza.
- 47 rzeczywistych adresów URL odzyskanych z hiperłączy osadzonych w komórkach Excela.
- 18 pozycji wymiarowych.
- 12 kategorii kosztowych z zakładki `Podsumowanie` (w tym RTV = 0 zł).
- Suma pozycji wliczonych do budżetu: **51 969,81 zł**.
- Rezerwa 10%: **5 196,98 zł**.
- Razem z rezerwą: **57 166,79 zł**.
- Dwie dodatkowe lampy o wartości **920 zł** są opcjonalne i pozostają poza sumą bazową.
- Limit projektu pozostaje ustawiony na **50 000 zł**.

Pulpit liczy sumy z aktualnej listy pozycji zakupowych. Wykres kategorii obejmuje wszystkie kategorie z arkusza, także puste wartości zerowe. Linki są widoczne jako przyciski „Otwórz”. Formularz edycji przyjmuje pełny URL albo samą domenę.

## Wdrożenie

1. Rozpakuj ZIP.
2. Wgraj zawartość katalogu projektu do głównego katalogu repozytorium GitHub `foresteria-2`, zastępując stare pliki. Zachowaj strukturę `src/` i `public/`.
3. **Nie wgrywaj pliku `.env`**. Zmienne `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY` pozostają w ustawieniach Netlify.
4. W Supabase → SQL Editor uruchom cały plik `supabase_setup.sql`. Skrypt jest powtarzalny: tworzy/uzupełnia tabele, wstawia lub aktualizuje pozycje z arkusza i linki, a istniejące flagi „kupione” zachowuje. Limit budżetu 50 000 zł nie jest nadpisywany.
5. Po commicie GitHub Netlify powinien automatycznie wykonać deploy. Build: `npm run build`, katalog publikacji: `dist`.

## Kontrola po imporcie

W Supabase uruchom:

```sql
select
  count(*) as liczba_pozycji,
  count(*) filter (where link is not null and length(trim(link)) > 0) as liczba_linkow,
  round(sum(price) filter (where include_in_budget), 2) as suma_bez_rezerwy,
  round(sum(price) filter (where not include_in_budget), 2) as pozycje_opcjonalne
from public.shopping_items
where source_key is not null;
```

Oczekiwany wynik: **78 pozycji**, **47 linków**, **51 969,81 zł** sumy bazowej i **920,00 zł** opcjonalnych pozycji.
Aktualizacja.
