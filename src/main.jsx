import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import {
  LayoutDashboard, House, ShoppingBasket, Ruler, Images, Wallet, Lock, LogOut,
  Plus, Check, Trash2, ExternalLink, Menu, X, Leaf, ArrowUpRight, RefreshCw,
  Search, Pencil, CheckCircle2, AlertTriangle, CircleHelp, Settings, PackageCheck,
  SlidersHorizontal, ChevronDown, Copy, Mail, DoorOpen, Sofa, Bath, PlugZap,
  Refrigerator, CalendarDays, MapPin, RotateCcw, Save, Sparkles
} from 'lucide-react';
import seed from './data.json';
import roomEmptyImage from './assets/foresteria-room-empty.png';
import roomTvImage from './assets/foresteria-room-tv.png';
import './style.css';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const GALLERY_BUCKET = 'foresteria-gallery';
const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  realtime: { params: { eventsPerSecond: 10 } }
}) : null;

// Safe values used by the public dashboard. Property identifiers, measurements,
// handover date and apartment/parking prices are fetched only for an admin session.
const DEFAULT_SETTINGS = { id: 1, budget_limit: 50000, reserve_rate: 0.1 };
const PUBLIC_TABS = ['Pulpit', 'Zakupy', 'Inspiracje'];


const NAV = [
  ['Pulpit', LayoutDashboard], ['Pomieszczenia', House], ['Zakupy', ShoppingBasket],
  ['Wyposażenie', Ruler], ['Inspiracje', Images], ['Finanse', Wallet]
];
const ROOMS = [
  { name: 'Salon', icon: Sofa, description: 'Sofa, RTV, stolik i strefa dzienna' },
  { name: 'Sypialnia', icon: DoorOpen, description: 'Łóżko, szafki nocne i przechowywanie' },
  { name: 'Kuchnia', icon: Refrigerator, description: 'Zabudowa, blat, zlew i AGD' },
  { name: 'Łazienka', icon: Bath, description: 'Płytki, prysznic i wyposażenie' },
  { name: 'Hol', icon: House, description: 'Zabudowa i wejście' },
  { name: 'Instalacje', icon: PlugZap, description: 'Oświetlenie i osprzęt elektryczny' }
];
const SPREADSHEET_CATEGORIES = [
  'Kuchnia', 'AGD', 'Łazienka – płytki i chemia', 'Łazienka – wyposażenie i drzwi',
  'Elektryka – oświetlenie', 'Elektryka – osprzęt', 'Podłoga', 'Ściany i sufity',
  'Narzędzia i drobiazgi', 'RTV', 'Meble', 'Tekstylia i dodatki'
];

const PALETTE = [
  { name: 'Zieleń leśna', hex: '#2F4B3A', share: '10%', usage: 'Fronty dolne kuchni, sofa, ściana akcentowa, tekstylia.' },
  { name: 'Beż / krem', hex: '#D9C9A8', share: '60%', usage: 'Ściany, fronty górne, płytki, lodówka retro i zasłony.' },
  { name: 'Ciemne drewno / orzech', hex: '#4B3424', share: '30%', usage: 'Podłoga, blat, rama łóżka, meble i ramki.' },
  { name: 'Mosiądz szczotkowany', hex: '#B08D57', share: 'Metal', usage: 'Baterie, uchwyty, lampy i lustro.' },
  { name: 'Czerń matowa', hex: '#1F1F1F', share: 'Metal', usage: 'Płyta, piekarnik, profile, armatura i część lamp.' }
];

const localInventory = []; // Detailed room dimensions are never bundled for public visitors.
const localPurchases = seed.purchases.map((item, index) => ({
  ...item, id: `local-${item.source_key}`, purchased: false, sort_order: index
}));

const currency = value => new Intl.NumberFormat('pl-PL', {
  style: 'currency', currency: 'PLN', maximumFractionDigits: 2
}).format(Number(value) || 0);
const number = value => Number(value || 0).toLocaleString('pl-PL', { maximumFractionDigits: 2 });
const cleanError = error => error?.message || error?.error_description || 'Nieznany błąd.';
const isLocalId = id => String(id || '').startsWith('local-');
function normalizeProductLink(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed;
  try { parsed = new URL(candidate); } catch { throw new Error('Wklej poprawny adres produktu, np. https://sklep.pl/produkt.'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
    throw new Error('Link musi prowadzić do adresu internetowego http:// lub https://.');
  }
  return parsed.href;
}

function friendlyAuthError(error) {
  const message = cleanError(error).toLowerCase();
  if (message.includes('invalid login credentials')) return 'Nieprawidłowy e-mail lub hasło. Sprawdź konto w Supabase → Authentication → Users. Możesz też użyć opcji „Ustaw nowe hasło”.';
  if (message.includes('email not confirmed')) return 'Adres e-mail nie został potwierdzony. W Supabase → Authentication → Users sprawdź użytkownika i oznacz e-mail jako potwierdzony.';
  if (message.includes('too many requests')) return 'Zbyt wiele prób logowania. Odczekaj chwilę albo skorzystaj z resetowania hasła.';
  if (message.includes('fetch')) return 'Nie udało się połączyć z Supabase. Sprawdź zmienne VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY w Netlify.';
  return cleanError(error);
}

function App() {
  const [tab, setTab] = useState('Pulpit');
  const [mobileNav, setMobileNav] = useState(false);
  const [session, setSession] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [profileState, setProfileState] = useState('anonymous');
  const [profileError, setProfileError] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [purchases, setPurchases] = useState(localPurchases);
  const [inventory, setInventory] = useState(localInventory);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMode, setDataMode] = useState('local');
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Wszystkie');
  const [purchaseFilter, setPurchaseFilter] = useState('Wszystkie');
  const [roomFilter, setRoomFilter] = useState('Salon');
  const [purchaseEditor, setPurchaseEditor] = useState(null);
  const [inventoryEditor, setInventoryEditor] = useState(null);
  const [settingsEditor, setSettingsEditor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [productLookupBusy, setProductLookupBusy] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryError, setGalleryError] = useState('');

  const notify = useCallback((kind, message) => {
    setNotice({ kind, message });
    window.clearTimeout(notify.timeout);
    notify.timeout = window.setTimeout(() => setNotice(null), 6500);
  }, []);

  const loadGallery = useCallback(async (quiet = false) => {
    if (!supabase) {
      setGalleryPhotos([]);
      setGalleryError('Brak połączenia z Supabase. Nie można pobrać galerii online.');
      return;
    }
    if (!quiet) setGalleryLoading(true);
    try {
      const { data, error } = await supabase.storage
        .from(GALLERY_BUCKET)
        .list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      const photos = (data || [])
        .filter(file => file?.name && /\.(jpe?g|png|webp|gif|avif)$/i.test(file.name))
        .map(file => {
          const { data: publicData } = supabase.storage.from(GALLERY_BUCKET).getPublicUrl(file.name);
          const caption = file.name
            .replace(/^([a-f0-9-]{20,})-/, '')
            .replace(/\.[^.]+$/, '')
            .replace(/[-_]+/g, ' ');
          return {
            id: file.id || file.name,
            path: file.name,
            src: publicData.publicUrl,
            alt: caption || 'Zdjęcie mieszkania',
            caption: caption || 'Zdjęcie mieszkania',
            uploaded: true,
            createdAt: file.created_at || file.updated_at || null
          };
        });
      setGalleryPhotos(photos);
      setGalleryError('');
    } catch (error) {
      setGalleryError(`Nie udało się pobrać galerii: ${cleanError(error)}. Sprawdź, czy został uruchomiony plik supabase_gallery_setup.sql.`);
    } finally {
      if (!quiet) setGalleryLoading(false);
    }
  }, []);

  const loadData = useCallback(async (quiet = false) => {
    if (!supabase) {
      setDataMode('local');
      setInventory(admin ? localInventory : []);
      return;
    }
    if (!quiet) setDataBusy(true);

    const inventoryPromise = admin
      ? supabase.from('items').select('*').order('sort_order', { ascending: true })
      : Promise.resolve({ data: [], error: null });
    const settingsTable = admin ? 'project_settings' : 'project_public_settings';
    const [purchaseResult, inventoryResult, settingsResult] = await Promise.all([
      supabase.from('shopping_items').select('*').order('sort_order', { ascending: true }),
      inventoryPromise,
      supabase.from(settingsTable).select('*').eq('id', 1).maybeSingle()
    ]);

    if (purchaseResult.error) {
      setDataMode('local');
      setPurchases(localPurchases);
      setInventory([]);
      if (!quiet) notify('error', `Nie udało się wczytać listy zakupów: ${cleanError(purchaseResult.error)}. Wyświetlam dane dołączone do aplikacji.`);
    } else {
      const pRows = purchaseResult.data || [];
      setPurchases(pRows.length ? pRows : localPurchases);
      setDataMode(pRows.length ? 'remote' : 'local');
      if (!pRows.length && !quiet) notify('warning', 'Lista zakupów w bazie jest pusta. Wyświetlam kopię z arkusza.');
    }

    if (admin) {
      if (inventoryResult.error) {
        setInventory([]);
        if (!quiet) notify('error', `Nie udało się wczytać prywatnych wymiarów lokalu: ${cleanError(inventoryResult.error)}`);
      } else {
        setInventory(inventoryResult.data || []);
      }
    } else {
      setInventory([]);
    }

    if (settingsResult.error) {
      setSettings(DEFAULT_SETTINGS);
      if (!quiet) notify('warning', `Nie udało się pobrać ustawień pulpitu: ${cleanError(settingsResult.error)}. Używam bezpiecznych wartości domyślnych.`);
    } else if (settingsResult.data) {
      setSettings({ ...DEFAULT_SETTINGS, ...settingsResult.data });
    } else {
      setSettings(DEFAULT_SETTINGS);
    }

    if (!quiet) setDataBusy(false);
  }, [notify, admin]);

  useEffect(() => {
    if (!supabase) return undefined;
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setProfileError(cleanError(error));
      setSession(data?.session || null);
    }).catch(error => alive && setProfileError(cleanError(error)));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) setSession(nextSession);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session?.user?.id || !supabase) {
      setAdmin(false);
      setProfileState('anonymous');
      return undefined;
    }
    let alive = true;
    setProfileState('checking');
    supabase.from('profiles').select('is_admin').eq('id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setAdmin(false);
          setProfileState('error');
          setProfileError(cleanError(error));
          setLoginError(`Logowanie do Auth przebiegło poprawnie, ale nie można sprawdzić roli administratora: ${cleanError(error)}`);
          return;
        }
        if (data?.is_admin) {
          setAdmin(true);
          setProfileState('admin');
          setProfileError('');
          setLoginOpen(false);
          setLoginError('');
          notify('success', 'Zalogowano jako administrator. Edycja i zapis są aktywne.');
        } else {
          setAdmin(false);
          setProfileState(data ? 'not-admin' : 'missing-profile');
          setLoginError(data
            ? 'Konto jest zalogowane, ale profil nie ma uprawnień administratora (is_admin = false). Wykonaj zapytanie SQL pokazane niżej.'
            : 'Konto jest zalogowane, ale brakuje rekordu w public.profiles. Wykonaj zapytanie SQL pokazane niżej.');
        }
      }).catch(error => {
        if (!alive) return;
        setAdmin(false);
        setProfileState('error');
        setProfileError(cleanError(error));
        setLoginError(cleanError(error));
      });
    return () => { alive = false; };
  }, [session?.user?.id, notify]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { if (tab === 'Inspiracje') loadGallery(); }, [tab, loadGallery]);

  useEffect(() => {
    if (!supabase) return undefined;
    let channel = supabase.channel('foresteria-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items' }, () => loadData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_public_settings' }, () => loadData(true));
    if (admin) {
      channel = channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, () => loadData(true))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'project_settings' }, () => loadData(true));
    }
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadData, admin]);

  const includedTotal = useMemo(() => purchases.filter(x => x.include_in_budget !== false).reduce((sum, item) => sum + Number(item.price || 0), 0), [purchases]);
  const optionalTotal = useMemo(() => purchases.filter(x => x.include_in_budget === false).reduce((sum, item) => sum + Number(item.price || 0), 0), [purchases]);
  const estimateWithReserve = includedTotal * (1 + Number(settings.reserve_rate ?? 0.1));
  const purchasedTotal = useMemo(() => purchases.filter(x => x.purchased && x.include_in_budget !== false).reduce((sum, item) => sum + Number(item.price || 0), 0), [purchases]);
  const purchasedCount = purchases.filter(x => x.purchased).length;
  const progress = purchases.length ? Math.round(purchasedCount / purchases.length * 100) : 0;
  const groupedTotals = useMemo(() => {
    const groups = Object.fromEntries(SPREADSHEET_CATEGORIES.map(name => [name, 0]));
    purchases.filter(x => x.include_in_budget !== false).forEach(item => {
      const category = item.category || 'Inne';
      groups[category] = (groups[category] || 0) + Number(item.price || 0);
    });
    return Object.entries(groups).sort((a, b) => b[1] - a[1]);
  }, [purchases]);
  const categories = useMemo(() => ['Wszystkie', ...Array.from(new Set(purchases.map(x => x.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pl'))], [purchases]);

  const filteredPurchases = useMemo(() => purchases.filter(item => {
    if (tab === 'Pomieszczenia') {
      return roomMatches(item.room, roomFilter, `${item.category || ''} ${item.name || ''} ${item.notes || ''}`);
    }
    const matchesSearch = `${item.name} ${item.category} ${item.vendor || ''} ${item.notes || ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'Wszystkie' || item.category === categoryFilter;
    const matchesStatus = purchaseFilter === 'Wszystkie' || (purchaseFilter === 'Kupione' ? item.purchased : !item.purchased);
    return matchesSearch && matchesCategory && matchesStatus;
  }), [purchases, search, categoryFilter, purchaseFilter, tab, roomFilter]);

  const filteredInventory = useMemo(() => inventory.filter(item => tab !== 'Pomieszczenia' || roomMatches(item.room, roomFilter, `${item.category || ''} ${item.name || ''} ${item.notes || ''}`)), [inventory, tab, roomFilter]);

  async function doLogin(event) {
    event.preventDefault();
    if (!supabase) { setLoginError('Brak konfiguracji Supabase. Uzupełnij zmienne VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY w Netlify i wykonaj ponowny deploy.'); return; }
    setLoginBusy(true); setLoginError(''); setProfileError('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) { setLoginError(friendlyAuthError(error)); return; }
      if (!data?.session) { setLoginError('Supabase nie zwrócił aktywnej sesji. Sprawdź konto w Authentication → Users.'); return; }
      setSession(data.session);
      setLoginError('Dane logowania przyjęte. Sprawdzam uprawnienia administratora…');
    } catch (error) {
      setLoginError(friendlyAuthError(error));
    } finally {
      setLoginBusy(false);
    }
  }

  async function recheckAdminAccess() {
    if (!supabase || !session?.user?.id) return;
    setLoginBusy(true); setLoginError('Sprawdzam uprawnienia…');
    const { data, error } = await supabase.from('profiles').select('is_admin').eq('id', session.user.id).maybeSingle();
    setLoginBusy(false);
    if (error) { setProfileState('error'); setProfileError(cleanError(error)); setLoginError(`Nie udało się sprawdzić roli: ${cleanError(error)}`); return; }
    if (data?.is_admin) {
      setAdmin(true); setProfileState('admin'); setProfileError(''); setLoginError(''); setLoginOpen(false);
      notify('success', 'Uprawnienia administratora aktywne. Możesz edytować i zapisywać dane.');
    } else {
      setAdmin(false); setProfileState(data ? 'not-admin' : 'missing-profile');
      setLoginError('Wciąż nie ma uprawnień administratora. Sprawdź, czy zapytanie SQL zostało wykonane i zwróciło Twój adres e-mail z is_admin = true.');
    }
  }

  async function resetPassword() {
    if (!supabase) { setLoginError('Brak połączenia z Supabase.'); return; }
    if (!email.trim()) { setLoginError('Najpierw wpisz adres e-mail do resetowania hasła.'); return; }
    setResetBusy(true); setLoginError('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    setResetBusy(false);
    setLoginError(error ? friendlyAuthError(error) : 'Wysłano wiadomość z linkiem do ustawienia nowego hasła. Sprawdź skrzynkę i folder SPAM.');
  }

  const navigateTo = useCallback((nextTab) => {
    if (!admin && !PUBLIC_TABS.includes(nextTab)) {
      setLoginError('Ta sekcja jest prywatna. Zaloguj się jako administrator, aby ją otworzyć.');
      setProfileError('');
      setLoginOpen(true);
      setMobileNav(false);
      return;
    }
    setTab(nextTab);
    setMobileNav(false);
  }, [admin]);

  useEffect(() => {
    if (!admin && !PUBLIC_TABS.includes(tab)) setTab('Pulpit');
  }, [admin, tab]);

  async function logout() {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) notify('error', cleanError(error));
    }
    setSession(null); setAdmin(false); setProfileState('anonymous'); setTab('Pulpit');
    notify('success', 'Wylogowano. Publiczny podgląd pozostaje dostępny.');
  }

  async function togglePurchased(item) {
    if (!admin) { notify('warning', 'Odhaczanie zakupów jest dostępne po zalogowaniu jako administrator.'); return; }
    if (dataMode !== 'remote' || !item.id || isLocalId(item.id)) { notify('error', 'Dane zakupów nie są jeszcze zapisane w Supabase. Uruchom supabase_setup.sql.'); return; }
    const next = !item.purchased;
    const { error } = await supabase.from('shopping_items').update({ purchased: next, updated_at: new Date().toISOString() }).eq('id', item.id);
    if (error) { notify('error', `Nie zapisano statusu: ${cleanError(error)}`); return; }
    setPurchases(list => list.map(x => x.id === item.id ? { ...x, purchased: next } : x));
  }

  async function savePurchase(event) {
    event.preventDefault();
    if (!admin || !supabase) return;
    setSaving(true);
    const edit = purchaseEditor;
    const quantity = Number(edit.quantity || 0);
    const unitPrice = Number(edit.unit_price || 0);
    let productLink;
    try { productLink = normalizeProductLink(edit.link); }
    catch (error) { setSaving(false); notify('error', error.message); return; }
    const payload = {
      name: edit.name.trim(), category: edit.category || 'Inne', source_group: edit.source_group || 'Własne',
      room: edit.room || null, quantity, unit: edit.unit || 'szt.', unit_price: unitPrice,
      price: Math.round(quantity * unitPrice * 100) / 100, vendor: edit.vendor || null,
      price_source: edit.price_source || null, style: edit.style || null, link: productLink,
      notes: edit.notes || null, include_in_budget: edit.include_in_budget !== false,
      purchased: !!edit.purchased, updated_at: new Date().toISOString()
    };
    let result;
    if (edit.id && !isLocalId(edit.id)) result = await supabase.from('shopping_items').update(payload).eq('id', edit.id).select().single();
    else result = await supabase.from('shopping_items').insert(payload).select().single();
    setSaving(false);
    if (result.error) { notify('error', `Błąd zapisu zakupu: ${cleanError(result.error)}`); return; }
    setPurchases(list => edit.id && !isLocalId(edit.id) ? list.map(x => x.id === edit.id ? result.data : x) : [...list, result.data]);
    setPurchaseEditor(null); notify('success', 'Zapisano pozycję zakupową.');
  }

  async function lookupProduct(item) {
    if (!admin || !session?.access_token) {
      notify('error', 'Zaloguj się jako administrator, aby użyć rozpoznawania produktów.');
      return;
    }
    const link = String(item?.link || '').trim();
    if (!link) {
      notify('warning', 'Najpierw wklej link do produktu.');
      return;
    }
    setProductLookupBusy(true);
    try {
      const response = await fetch('/api/product-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ url: link })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `Nie udało się rozpoznać produktu (HTTP ${response.status}).`);
      }
      setPurchaseEditor(current => current ? {
        ...current,
        name: result.name || current.name,
        vendor: result.vendor || current.vendor,
        unit_price: Number.isFinite(Number(result.unit_price)) ? Number(result.unit_price) : current.unit_price,
        price_source: result.price_source || 'AI — odczyt strony produktu',
        link: result.link || current.link
      } : current);
      const priceText = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' }).format(result.unit_price);
      notify('success', `AI rozpoznało: ${result.name || 'produkt'} · ${priceText}. Sprawdź dane i kliknij „Zapisz pozycję”.`);
    } catch (error) {
      notify('error', error?.message || 'Nie udało się odczytać produktu.');
    } finally {
      setProductLookupBusy(false);
    }
  }

  async function deletePurchase(item) {
    if (!admin || !supabase || isLocalId(item.id)) return;
    if (!window.confirm(`Usunąć pozycję „${item.name}”?`)) return;
    const { error } = await supabase.from('shopping_items').delete().eq('id', item.id);
    if (error) { notify('error', `Nie usunięto pozycji: ${cleanError(error)}`); return; }
    setPurchases(list => list.filter(x => x.id !== item.id)); notify('success', 'Usunięto pozycję.');
  }

  async function saveInventory(event) {
    event.preventDefault();
    if (!admin || !supabase) return;
    setSaving(true);
    const edit = inventoryEditor;
    let productLink;
    try { productLink = normalizeProductLink(edit.link); }
    catch (error) { setSaving(false); notify('error', error.message); return; }
    const payload = {
      name: edit.name.trim(), room: edit.room || '', dimensions: edit.dimensions || '', height: edit.height || '',
      status: edit.status || 'Do kupienia', price: Number(edit.price || 0), link: productLink || '',
      notes: edit.notes || '', category: 'Wyposażenie'
    };
    let result;
    if (edit.id && !isLocalId(edit.id)) result = await supabase.from('items').update(payload).eq('id', edit.id).select().single();
    else result = await supabase.from('items').insert(payload).select().single();
    setSaving(false);
    if (result.error) { notify('error', `Błąd zapisu wyposażenia: ${cleanError(result.error)}`); return; }
    setInventory(list => edit.id && !isLocalId(edit.id) ? list.map(x => x.id === edit.id ? result.data : x) : [...list, result.data]);
    setInventoryEditor(null); notify('success', 'Zapisano element wyposażenia.');
  }

  async function deleteInventory(item) {
    if (!admin || !supabase || isLocalId(item.id)) return;
    if (!window.confirm(`Usunąć „${item.name}” z listy wymiarów?`)) return;
    const { error } = await supabase.from('items').delete().eq('id', item.id);
    if (error) { notify('error', `Nie usunięto elementu: ${cleanError(error)}`); return; }
    setInventory(list => list.filter(x => x.id !== item.id)); notify('success', 'Usunięto element.');
  }

  async function uploadGalleryFiles(fileList) {
    if (!admin || !supabase) {
      notify('error', 'Dodawanie zdjęć wymaga zalogowania jako administratora.');
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const maxBytes = 12 * 1024 * 1024;
    const invalid = files.filter(file => !['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type) || file.size > maxBytes);
    if (invalid.length) {
      notify('error', `Pominięto ${invalid.length} plik(ów). Wybierz JPG, PNG, WEBP, GIF lub AVIF do 12 MB każdy.`);
    }
    const valid = files.filter(file => ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type) && file.size <= maxBytes);
    if (!valid.length) return;

    setGalleryUploading(true);
    let uploaded = 0;
    const errors = [];
    try {
      for (const file of valid) {
        const safeName = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'zdjecie';
        const unique = window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const path = `${unique}-${safeName}`;
        try {
          const { error } = await supabase.storage.from(GALLERY_BUCKET).upload(path, file, {
            cacheControl: '3600', upsert: false, contentType: file.type
          });
          if (error) errors.push(`${file.name}: ${error.message}`);
          else uploaded += 1;
        } catch (error) {
          errors.push(`${file.name}: ${cleanError(error)}`);
        }
      }
      await loadGallery(true);
    } finally {
      setGalleryUploading(false);
    }
    if (errors.length) notify('error', `Wysłano ${uploaded} zdjęć. Błędy: ${errors.join(' | ')}`);
    else notify('success', `Dodano ${uploaded} zdjęć do galerii. Są teraz widoczne na innych urządzeniach.`);
  }

  async function deleteGalleryPhoto(photo) {
    if (!admin || !supabase || !photo?.path) return;
    if (!window.confirm(`Usunąć zdjęcie „${photo.caption}” z galerii?`)) return;
    try {
      const { error } = await supabase.storage.from(GALLERY_BUCKET).remove([photo.path]);
      if (error) throw error;
      await loadGallery(true);
      notify('success', 'Usunięto zdjęcie z galerii.');
    } catch (error) {
      notify('error', `Nie udało się usunąć zdjęcia: ${cleanError(error)}`);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    if (!admin || !supabase) return;
    setSaving(true);
    const payload = {
      budget_limit: Number(settings.budget_limit || 0), reserve_rate: Number(settings.reserve_rate || 0),
      room_height_m: Number(settings.room_height_m || 0), updated_at: new Date().toISOString()
    };
    const { data, error } = await supabase.from('project_settings').update(payload).eq('id', 1).select().single();
    setSaving(false);
    if (error) { notify('error', `Nie zapisano ustawień: ${cleanError(error)}`); return; }
    setSettings(prev => ({ ...prev, ...data })); setSettingsEditor(false); notify('success', 'Zapisano ustawienia projektu.');
  }

  const openNewPurchase = () => setPurchaseEditor({ name: '', category: 'Inne', source_group: 'Własne', room: 'Całe mieszkanie', quantity: 1, unit: 'szt.', unit_price: 0, vendor: '', price_source: '', style: '', link: '', notes: '', include_in_budget: true, purchased: false });
  const openNewInventory = () => setInventoryEditor({ name: '', room: 'Salon', dimensions: '', height: 'Do ustalenia', status: 'Do kupienia', price: 0, link: '', notes: '' });

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Leaf size={21}/></div><div><b>FORESTERIA</b><small>WŁASNY KĄT ZA LASEM</small></div><button className="mobile-close" onClick={() => setMobileNav(false)} aria-label="Zamknij menu"><X/></button></div>
      <div className="sidebar-label">PRZESTRZEŃ PROJEKTU</div>
      <nav>{NAV.filter(([name]) => admin || PUBLIC_TABS.includes(name)).map(([name, Icon]) => <button key={name} className={`nav-item ${tab === name ? 'active' : ''}`} onClick={() => navigateTo(name)}><Icon size={18}/><span>{name}</span>{name === 'Zakupy' && <small>{purchases.length}</small>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="public-note"><Lock size={16}/><div><b>Publiczny podgląd</b><small>Edycja tylko dla administratora</small></div></div>
        {admin ? <button className="sidebar-login" onClick={logout}><LogOut size={16}/> Wyloguj ({session?.user?.email || 'admin'})</button> : <button className="sidebar-login" onClick={() => { setLoginError(''); setProfileError(''); setLoginOpen(true); }}><Lock size={16}/> Panel administratora</button>}
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Otwórz menu"><Menu/></button>
        <div><div className="eyebrow">{admin ? `FORESTERIA / ${settings.location || 'LOKAL'}` : 'FORESTERIA / PUBLICZNY PODGLĄD'}</div><h1>{tab === 'Pulpit' ? 'Własny kąt za lasem.' : tab}</h1></div>
        <div className="topbar-right"><span className={`sync-pill ${dataMode === 'remote' ? 'is-live' : ''}`}><i/>{dataMode === 'remote' ? 'Synchronizacja aktywna' : 'Podgląd danych'}</span>
          {admin ? <button className="outline-btn" onClick={logout}><LogOut size={15}/> Wyloguj</button> : <button className="outline-btn" onClick={() => { setLoginError(''); setProfileError(''); setLoginOpen(true); }}><Lock size={15}/> Zaloguj</button>}
          <button className="icon-btn" title="Odśwież dane" onClick={() => loadData()} disabled={dataBusy}><RefreshCw size={16} className={dataBusy ? 'spin' : ''}/></button>
        </div>
      </header>

      {!supabase && <div className="alert alert-error"><AlertTriangle size={17}/> Brak konfiguracji Supabase. Wymagane są zmienne VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY w ustawieniach Cloudflare Pages.</div>}
      {supabase && dataMode === 'local' && <div className="alert alert-warning"><AlertTriangle size={17}/><div><b>Wyświetlam kopię danych z projektu.</b><span>Nie potwierdzono odczytu tabeli shopping_items. Uruchom plik <code>supabase_setup.sql</code> w Supabase, aby aktywować zapis i synchronizację.</span></div></div>}
      {profileError && <div className="alert alert-error"><AlertTriangle size={17}/><span>Problem z sesją lub profilem administratora: {profileError}</span></div>}
      {notice && <div className={`alert alert-${notice.kind}`} role="status">{notice.kind === 'error' ? <AlertTriangle size={17}/> : <CheckCircle2 size={17}/>}<span>{notice.message}</span><button onClick={() => setNotice(null)} aria-label="Zamknij komunikat"><X size={15}/></button></div>}

      {tab === 'Pulpit' && <Dashboard settings={settings} purchases={purchases} inventory={inventory} purchasedTotal={purchasedTotal} includedTotal={includedTotal} optionalTotal={optionalTotal} estimateWithReserve={estimateWithReserve} progress={progress} groupedTotals={groupedTotals} linkCount={purchases.filter(item => !!item.link).length} onNavigate={navigateTo} admin={admin} onEditSettings={() => setSettingsEditor(true)}/>}
      {tab === 'Pomieszczenia' && admin && <RoomsView roomFilter={roomFilter} setRoomFilter={setRoomFilter} purchases={filteredPurchases} inventory={filteredInventory} admin={admin} onToggle={togglePurchased} onEditPurchase={setPurchaseEditor} onEditInventory={setInventoryEditor} onAddPurchase={openNewPurchase} onAddInventory={openNewInventory} onDeletePurchase={deletePurchase} onDeleteInventory={deleteInventory}/>}
      {tab === 'Zakupy' && <PurchasesView items={filteredPurchases} categories={categories} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} purchaseFilter={purchaseFilter} setPurchaseFilter={setPurchaseFilter} search={search} setSearch={setSearch} admin={admin} onToggle={togglePurchased} onEdit={setPurchaseEditor} onAdd={openNewPurchase} onDelete={deletePurchase}/>}
      {tab === 'Wyposażenie' && admin && <InventoryView items={inventory} admin={admin} onEdit={setInventoryEditor} onAdd={openNewInventory} onDelete={deleteInventory}/>}
      {tab === 'Inspiracje' && <Inspirations admin={admin} photos={galleryPhotos} loading={galleryLoading} uploading={galleryUploading} error={galleryError} onUpload={uploadGalleryFiles} onDelete={deleteGalleryPhoto} onReload={() => loadGallery()}/>}
      {tab === 'Finanse' && admin && <FinanceView settings={settings} purchases={purchases} includedTotal={includedTotal} purchasedTotal={purchasedTotal} estimateWithReserve={estimateWithReserve} groupedTotals={groupedTotals} admin={admin} onEditSettings={() => setSettingsEditor(true)}/>}

      <footer className="footer"><span>{admin ? `FORESTERIA · ${settings.project_code || 'PROJEKT'} · ${settings.location || ''}` : 'FORESTERIA'}</span><span>Mid-century modern · Zieleń leśna · Beż · Orzech</span></footer>
    </main>

    {loginOpen && <div className="modal-backdrop" onClick={() => { setLoginOpen(false); setLoginError(''); }}><form className="modal login-modal" onSubmit={doLogin} onClick={e => e.stopPropagation()}>
      <button type="button" className="modal-x" onClick={() => { setLoginOpen(false); setLoginError(''); }} aria-label="Zamknij"><X/></button>
      <div className="modal-icon"><Lock size={20}/></div><div className="eyebrow">STREFA PRYWATNA</div><h2>Panel administratora</h2><p>Zaloguj się kontem utworzonym w Supabase → Authentication → Users.</p>
      <label>E-mail<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required placeholder="adres e-mail administratora"/></label>
      <label>Hasło<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="hasło konta Supabase"/></label>
      {loginError && <div className={`login-feedback ${profileState === 'admin' ? 'good' : 'bad'}`}><AlertTriangle size={16}/><span>{loginError}</span></div>}
      {(profileState === 'missing-profile' || profileState === 'not-admin') && session?.user?.email && <div className="sql-help"><b>Naprawa roli administratora</b><p>W Supabase → SQL Editor uruchom to zapytanie. Jest już wypełnione e-mailem aktualnie zalogowanego konta:</p><pre>{`insert into public.profiles (id, is_admin)\nselect id, true from auth.users\nwhere lower(email) = lower('${session.user.email.replaceAll("'", "''")}')\non conflict (id) do update set is_admin = true;`}</pre><p>Po uruchomieniu kliknij „Sprawdź uprawnienia”.</p><button type="button" className="link-btn" onClick={recheckAdminAccess} disabled={loginBusy}><RefreshCw size={14}/>{loginBusy ? 'Sprawdzanie…' : 'Sprawdź uprawnienia ponownie'}</button></div>}
      <button className="primary-btn full" disabled={loginBusy}>{loginBusy ? 'Logowanie…' : 'Zaloguj się'}</button>
      <button type="button" className="link-btn" onClick={resetPassword} disabled={resetBusy}><Mail size={14}/>{resetBusy ? 'Wysyłanie…' : 'Ustaw nowe hasło / resetuj hasło'}</button>
      {!supabase && <div className="login-feedback bad">Brak połączenia z Supabase. Sprawdź zmienne środowiskowe w Netlify.</div>}
    </form></div>}

    {purchaseEditor && <PurchaseModal item={purchaseEditor} setItem={setPurchaseEditor} onSubmit={savePurchase} onClose={() => setPurchaseEditor(null)} busy={saving} onLookup={lookupProduct} lookupBusy={productLookupBusy}/> }
    {inventoryEditor && <InventoryModal item={inventoryEditor} setItem={setInventoryEditor} onSubmit={saveInventory} onClose={() => setInventoryEditor(null)} busy={saving}/>}
    {settingsEditor && <SettingsModal settings={settings} setSettings={setSettings} onSubmit={saveSettings} onClose={() => setSettingsEditor(false)} busy={saving}/>}
  </div>;
}

function roomMatches(room, selected, category = '') {
  if (selected === 'Salon') return /salon|sofa|rtv|stolik|fotel/i.test(`${room || ''} ${category}`);
  if (selected === 'Sypialnia') return /sypial|łóż|materac|szafki nocne|lamp.{0,20}sypial/i.test(`${room || ''} ${category}`);
  if (selected === 'Kuchnia') return /kuchni|agd|lodówk|zmywark|okap|piekarnik|indukcj/i.test(`${room || ''} ${category}`);
  if (selected === 'Łazienka') return /łazien|prysznic|wc|gres|umywalk|hydroizol|płytki|pralk|suszark/i.test(`${room || ''} ${category}`);
  if (selected === 'Hol') return /hol|wejści|drzwi|szafa/i.test(`${room || ''} ${category}`);
  if (selected === 'Instalacje') return /elektryk|oświetlenie|osprzęt|gniazdo|łącznik|lampa|ramki|instalacje/i.test(`${room || ''} ${category}`);
  return false;
}

function SectionHeading({ eyebrow, title, children }) {
  return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div>{children}</div>;
}
function StatCard({ label, value, note, icon: Icon }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span>{Icon && <Icon size={16}/>}</div><b>{value}</b><small>{note}</small></div>;
}

function Dashboard({ settings, purchases, inventory, purchasedTotal, includedTotal, optionalTotal, estimateWithReserve, progress, groupedTotals, linkCount, onNavigate, admin, onEditSettings }) {
  const budget = Number(settings.budget_limit || 50000);
  const above = estimateWithReserve - budget;
  return <div className="page-content">
    <section className="hero-panel">
      <div className="hero-copy"><span className="hero-tag">PLAN WYKOŃCZENIA</span><h2>Powoli. Świadomie.<br/><i>Po swojemu.</i></h2><p>Jeden panel na zakupy, postępy i inspiracje. Szczegóły lokalu pozostają w strefie administratora.</p>{admin && <div className="hero-meta"><span><MapPin size={14}/> {settings.location}</span><span><House size={14}/> {number(settings.area_m2)} m² + balkon {number(settings.balcony_area_m2)} m²</span></div>}</div>
      <div className="hero-symbol"><Leaf size={104} strokeWidth={0.75}/><span>F / 02</span></div>
    </section>
    <section className="stat-grid">
      <StatCard label="Plan zakupów · bez rezerwy" value={currency(includedTotal)} note="Na podstawie aktualnej listy zakupów" icon={ShoppingBasket}/>
      <StatCard label={`Plan z rezerwą ${number(Number(settings.reserve_rate ?? 0.1) * 100)}%`} value={currency(estimateWithReserve)} note="Wartość z podsumowania arkusza" icon={Wallet}/>
      <StatCard label="Twój limit" value={currency(budget)} note={above > 0 ? `Plan przekracza limit o ${currency(above)}` : `Pozostaje ${currency(-above)}`} icon={Ruler}/>
      <StatCard label="Pozycje zakupowe z arkusza" value={purchases.length} note={`${linkCount} linków produktowych${admin ? ` · ${inventory.length} pozycji wymiarowych` : ''}` } icon={PackageCheck}/>
    </section>
    <div className="dashboard-grid">
      <section className="panel budget-panel">
        <div className="panel-heading"><div><div className="eyebrow">KONTROLA BUDŻETU</div><h3>Plan do limitu</h3></div>{admin && <button className="icon-btn" title="Edytuj limit" onClick={onEditSettings}><Pencil size={15}/></button>}</div>
        <div className="budget-big"><b>{currency(estimateWithReserve)}</b><span>z rezerwą</span></div>
        <div className="budget-track"><div style={{ width: `${Math.min(100, estimateWithReserve / Math.max(1, budget) * 100)}%` }}/></div>
        <div className="budget-foot"><span>Limit {currency(budget)}</span><b className={above > 0 ? 'negative' : 'positive'}>{above > 0 ? `+${currency(above)}` : `−${currency(Math.abs(above))}`}</b></div>
        <p className="fine-print">Aktualny, szczegółowy arkusz wykazuje {currency(includedTotal)} bez rezerwy i {currency(estimateWithReserve)} z rezerwą. Starsza checklista miała wcześniejszy limit 34 800 zł — zachowujemy ją jako historyczny szacunek, nie jako aktualny kosztorys. Dwie dodatkowe lampy za 920 zł są opcjonalne i pozostają poza sumą bazową.</p>
      </section>
      <section className="panel progress-panel">
        <div className="eyebrow">REALIZACJA ZAKUPÓW</div><h3>Odhaczone pozycje</h3>
        <div className="progress-main"><div className="progress-ring" style={{ '--progress': `${progress}%` }}><b>{progress}%</b></div><div><b>{purchases.filter(x => x.purchased).length} / {purchases.length}</b><span>pozycji oznaczonych jako kupione</span><strong>{currency(purchasedTotal)}</strong><small>wartość odhaczonych zakupów</small></div></div>
        <button className="text-action" onClick={() => onNavigate('Zakupy')}>Otwórz listę zakupów <ArrowUpRight size={15}/></button>
      </section>
    </div>
    <section className="panel category-panel"><SectionHeading eyebrow="STRUKTURA WYDATKÓW" title="Koszty według kategorii z arkusza">{admin && <button className="text-action" onClick={() => onNavigate('Finanse')}>Pełne finanse <ArrowUpRight size={15}/></button>}</SectionHeading>
      <div className="category-bars">{groupedTotals.map(([name, value]) => <div className="category-bar-row" key={name}><span>{name}</span><div className="bar-track"><div style={{ width: `${value / Math.max(1, groupedTotals[0]?.[1] || 1) * 100}%` }}/></div><b>{currency(value)}</b></div>)}</div>
      <p className="fine-print category-footnote">W zestawieniu ujęto {purchases.filter(item => item.include_in_budget !== false).length} pozycji wliczanych do budżetu. Opcjonalne pozycje poza sumą: {currency(optionalTotal)}.</p>
    </section>
    {admin && <><SectionHeading eyebrow="STREFY MIESZKANIA" title="Projekt podzielony na pomieszczenia"/><div className="room-cards">{ROOMS.slice(0, 5).map(({ name, icon: Icon, description }) => <button className="room-tile" key={name} onClick={() => onNavigate('Pomieszczenia')}><span className="room-tile-icon"><Icon size={20}/></span><b>{name}</b><small>{description}</small><ArrowUpRight size={16}/></button>)}</div></>}
  </div>;
}

function RoomsView({ roomFilter, setRoomFilter, purchases, inventory, admin, onToggle, onEditPurchase, onEditInventory, onAddPurchase, onAddInventory, onDeletePurchase, onDeleteInventory }) {
  return <div className="page-content"><div className="intro-block"><div className="eyebrow">UKŁAD LOKALU</div><p>Wybierz strefę, aby zobaczyć przypisane zakupy i szczegółowe wymiary lokalu.</p></div>
    <div className="room-select-grid">{ROOMS.map(({ name, icon: Icon, description }) => <button key={name} onClick={() => setRoomFilter(name)} className={`room-select ${roomFilter === name ? 'selected' : ''}`}><Icon size={20}/><b>{name}</b><small>{description}</small></button>)}</div>
    <SectionHeading eyebrow={`WYBRANA STREFA · ${roomFilter.toUpperCase()}`} title="Zakupy w tej strefie">{admin && <button className="primary-btn" onClick={onAddPurchase}><Plus size={15}/> Dodaj zakup</button>}</SectionHeading>
    <PurchaseRows items={purchases} admin={admin} onToggle={onToggle} onEdit={onEditPurchase} onDelete={onDeletePurchase}/>
    <SectionHeading eyebrow="LISTA Z RZUTU MIESZKANIA" title="Wymiary i lokalizacja">{admin && <button className="outline-btn" onClick={onAddInventory}><Plus size={15}/> Dodaj wymiar</button>}</SectionHeading>
    <InventoryTable items={inventory} admin={admin} onEdit={onEditInventory} onDelete={onDeleteInventory}/>
  </div>;
}

function PurchasesView({ items, categories, categoryFilter, setCategoryFilter, purchaseFilter, setPurchaseFilter, search, setSearch, admin, onToggle, onEdit, onAdd, onDelete }) {
  return <div className="page-content"><SectionHeading eyebrow="LISTA ZAKUPOWA / DANE Z TWOJEGO ARKUSZA" title="Materiały, AGD, meble i dodatki">{admin && <button className="primary-btn" onClick={onAdd}><Plus size={15}/> Dodaj pozycję</button>}</SectionHeading>
    <div className="filter-panel"><div className="search-box"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Szukaj produktu, sklepu lub uwag…"/></div><div className="select-box"><SlidersHorizontal size={15}/><select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>{categories.map(x => <option key={x}>{x}</option>)}</select></div><div className="select-box"><CheckCircle2 size={15}/><select value={purchaseFilter} onChange={e => setPurchaseFilter(e.target.value)}><option>Wszystkie</option><option>Do kupienia</option><option>Kupione</option></select></div></div>
    <div className="list-count">Pokazano <b>{items.length}</b> pozycji. Odhaczenie i edycja są zapisywane w Supabase i synchronizowane między urządzeniami.</div>
    <PurchaseRows items={items} admin={admin} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete}/>
    {items.length === 0 && <div className="empty-state"><CircleHelp size={24}/><b>Brak pozycji dla tych filtrów</b><span>Zmień kategorię lub wpisz inne hasło.</span></div>}
  </div>;
}

function PurchaseRows({ items, admin, onToggle, onEdit, onDelete }) {
  return <div className="purchase-list">{items.map(item => <article className={`purchase-row ${item.purchased ? 'purchased' : ''}`} key={item.id || item.source_key}>
    <button className={`purchase-check ${item.purchased ? 'checked' : ''}`} onClick={() => onToggle(item)} disabled={!admin} title={admin ? 'Zmień status zakupu' : 'Dostępne po zalogowaniu jako administrator'}>{item.purchased && <Check size={14}/>}</button>
    <div className="purchase-info"><div className="purchase-meta"><span>{item.category}</span>{item.include_in_budget === false && <em>Opcjonalne · poza sumą arkusza</em>}</div><b>{item.name}</b><small>{number(item.quantity)} {item.unit || 'szt.'} {item.vendor && `· ${item.vendor}`}</small>{item.notes && <details><summary>Uwagi i źródło ceny</summary><p>{item.notes}</p>{item.price_source && <p><strong>Cena:</strong> {item.price_source}</p>}</details>}</div>
    <div className="purchase-cost"><b>{currency(item.price)}</b><small>{number(item.unit_price)} zł / {item.unit || 'szt.'}</small></div>
    {item.link && <a className="product-link-btn" href={item.link} target="_blank" rel="noopener noreferrer" title="Otwórz produkt w nowej karcie"><ExternalLink size={14}/><span>Otwórz</span></a>}
    {admin && !isLocalId(item.id) && <div className="row-actions"><button className="icon-btn" onClick={() => onEdit({ ...item })} title="Edytuj"><Pencil size={15}/></button><button className="icon-btn danger-icon" onClick={() => onDelete(item)} title="Usuń"><Trash2 size={15}/></button></div>}
  </article>)}</div>;
}

function InventoryView({ items, admin, onEdit, onAdd, onDelete }) {
  return <div className="page-content"><SectionHeading eyebrow="LISTA Z PDF „MEBLE I WYPOSAŻENIE”" title="Wymiary i lokalizacja mebli">{admin && <button className="primary-btn" onClick={onAdd}><Plus size={15}/> Dodaj element</button>}</SectionHeading>
    <div className="info-strip"><Ruler size={17}/><span>Wymiary szerokości i głębokości odczytano z rzutu bez skali. Wysokości to propozycje, nie wymiary z karty. Przed zamówieniem zmierz lokal i sprawdź kartę produktu.</span></div>
    <InventoryTable items={items} admin={admin} onEdit={onEdit} onDelete={onDelete}/>
  </div>;
}

function InventoryTable({ items, admin, onEdit, onDelete }) {
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>ELEMENT</th><th>LOKALIZACJA</th><th>SZER. × GŁĘB.</th><th>WYSOKOŚĆ</th><th>UWAGI</th><th>LINK</th>{admin && <th/>}</tr></thead><tbody>{items.map(item => <tr key={item.id}><td><b>{item.name}</b></td><td>{item.room}</td><td>{item.dimensions || '—'}</td><td>{item.height || '—'}</td><td>{item.notes || '—'}</td><td>{item.link ? <a className="table-link" href={item.link} target="_blank" rel="noopener noreferrer">Otwórz <ExternalLink size={12}/></a> : '—'}</td>{admin && !isLocalId(item.id) && <td className="table-actions"><button className="icon-btn" onClick={() => onEdit({ ...item })} title="Edytuj"><Pencil size={14}/></button><button className="icon-btn danger-icon" onClick={() => onDelete(item)} title="Usuń"><Trash2 size={14}/></button></td>}</tr>)}</tbody></table>{items.length === 0 && <div className="empty-state">Brak wymiarów w tej strefie.</div>}</div>;
}

function FinanceView({ settings, purchases, includedTotal, purchasedTotal, estimateWithReserve, groupedTotals, admin, onEditSettings }) {
  const budget = Number(settings.budget_limit || 50000);
  const remainder = budget - estimateWithReserve;
  return <div className="page-content"><SectionHeading eyebrow="FINANSE / KOSZTORYS {settings.project_code || 'PROJEKT'}" title="Budżet wykończenia">{admin && <button className="outline-btn" onClick={onEditSettings}><Pencil size={15}/> Zmień limit / rezerwę</button>}</SectionHeading>
    <div className="finance-summary-grid"><div className="finance-total"><span>Plan zakupów bez rezerwy</span><b>{currency(includedTotal)}</b><small>Ujęte w podsumowaniu arkusza</small></div><div className="finance-total"><span>Plan z rezerwą {number(Number(settings.reserve_rate || 0) * 100)}%</span><b>{currency(estimateWithReserve)}</b><small>Materiały, AGD, meble, dodatki i 10% buforu</small></div><div className="finance-total"><span>Zakupy oznaczone jako kupione</span><b>{currency(purchasedTotal)}</b><small>{purchases.filter(x => x.purchased).length} pozycji</small></div></div>
    <div className="budget-comparison"><div><span>Limit projektu</span><b>{currency(budget)}</b></div><div className="budget-track"><div style={{ width: `${Math.min(100, estimateWithReserve / Math.max(budget, 1) * 100)}%` }}/></div><strong className={remainder < 0 ? 'negative' : 'positive'}>{remainder < 0 ? `Przekroczenie limitu: ${currency(Math.abs(remainder))}` : `Zapas: ${currency(remainder)}`}</strong></div>
    <div className="finance-layout"><section className="panel"><div className="eyebrow">PODZIAŁ NA KATEGORIE</div><h3>Koszty z arkusza</h3><div className="finance-category-list">{groupedTotals.map(([name, value]) => <div key={name}><span>{name}</span><b>{currency(value)}</b></div>)}</div></section><section className="panel"><div className="eyebrow">ZAŁOŻENIA PROJEKTOWE</div><h3>Dane lokalu</h3><div className="assumption-list"><div><span>Powierzchnia użytkowa</span><b>{number(settings.area_m2)} m²</b></div><div><span>Balkon</span><b>{number(settings.balcony_area_m2)} m²</b></div><div><span>Założona wysokość</span><b>{number(settings.room_height_m)} m</b></div><div><span>Planowany odbiór</span><b>{settings.handover_date ? new Date(`${settings.handover_date}T12:00:00`).toLocaleDateString('pl-PL') : '—'}</b></div><div><span>Cena mieszkania</span><b>{currency(settings.apartment_price)}</b></div><div><span>Miejsce postojowe</span><b>{currency(settings.parking_price)}</b></div><div><span>Robocizna</span><b>0 zł · prace własne</b></div></div><div className="historical-note"><b>Starszy szacunek — archiwalna checklista</b><span>{currency(settings.legacy_plan)} plan zakupów przy limicie {currency(settings.legacy_budget)}. Nowszy arkusz kosztorysowy zastępuje tę kwotę jako aktualna podstawa planu.</span></div></section></div>
  </div>;
}

function Inspirations({ admin, photos, loading, uploading, error, onUpload, onDelete, onReload }) {
  const gallery = [
    {
      id: 'reference-empty', src: roomEmptyImage,
      alt: 'Puste wnętrze mieszkania z czarną przeszkloną ścianką',
      caption: 'Układ bazowy · ścianka z przeszkleniem', uploaded: false
    },
    {
      id: 'reference-tv', src: roomTvImage,
      alt: 'Wnętrze mieszkania z telewizorem na ścianie obok przeszklenia',
      caption: 'Wariant z telewizorem · strefa dzienna', uploaded: false
    },
    ...(photos || [])
  ];
  const [activeIndex, setActiveIndex] = useState(null);

  useEffect(() => {
    if (activeIndex !== null && activeIndex >= gallery.length) setActiveIndex(null);
  }, [activeIndex, gallery.length]);

  useEffect(() => {
    if (activeIndex === null) return undefined;
    const onKeyDown = event => {
      if (event.key === 'Escape') setActiveIndex(null);
      if (event.key === 'ArrowRight') setActiveIndex(index => (index + 1) % gallery.length);
      if (event.key === 'ArrowLeft') setActiveIndex(index => (index - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, gallery.length]);

  function handleFiles(event) {
    const files = event.target.files;
    if (files?.length) onUpload(files);
    event.target.value = '';
  }

  return <div className="page-content">
    <SectionHeading eyebrow="MOODBOARD / KIERUNEK ARANŻACJI" title="Mid-century modern · zieleń, beż i orzech"/>
    <p className="page-lead">Baza aranżacji: zieleń leśna jako akcent, beż jako tło, ciemne drewno jako główny materiał. Mosiądz i matowa czerń są detalami — bez nadmiaru chromu.</p>

    <section className="gallery-manager panel">
      <div className="gallery-manager-copy">
        <div className="eyebrow">GALERIA MIESZKANIA</div>
        <h3>Twoje zdjęcia i inspiracje</h3>
        <p>Dodane zdjęcia zapisują się online i będą widoczne na komputerze oraz telefonie.</p>
      </div>
      <div className="gallery-manager-actions">
        {admin ? <label className={`gallery-upload-button ${uploading ? 'is-busy' : ''}`}>
          <Images size={16}/><span>{uploading ? 'Wysyłanie zdjęć…' : 'Dodaj zdjęcia z komputera'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple disabled={uploading} onChange={handleFiles}/>
        </label> : <div className="gallery-login-hint"><Lock size={15}/> Zaloguj się jako administrator, aby dodawać lub usuwać zdjęcia.</div>}
        <button type="button" className="outline-btn" onClick={onReload} disabled={loading || uploading}><RefreshCw size={14} className={loading ? 'spin' : ''}/> Odśwież</button>
      </div>
      <div className="gallery-manager-foot">JPG, PNG, WEBP, GIF lub AVIF · maksymalnie 12 MB na zdjęcie.</div>
      {error && <div className="gallery-error" role="alert">{error}</div>}
      {loading && <div className="gallery-loading">Wczytuję galerię z internetu…</div>}
    </section>

    <div className="gallery-heading"><div><span className="eyebrow">WIZUALIZACJE I WARIANTY</span><h3>{gallery.length} zdjęć</h3></div><span>{photos?.length || 0} dodanych przez Ciebie</span></div>
    <div className="inspiration-photos gallery-grid gallery-user-grid">
      {gallery.map((photo, index) => <article className="gallery-photo-card" key={photo.id || photo.src}>
        <button type="button" className="gallery-card" onClick={() => setActiveIndex(index)} aria-label={`Powiększ zdjęcie: ${photo.caption}`}>
          <span className="gallery-image-wrap"><img src={photo.src} alt={photo.alt} loading="lazy" decoding="async"/><span className="gallery-zoom">Powiększ <ExternalLink size={13}/></span></span>
          <span className="gallery-caption">{photo.caption}</span>
        </button>
        {photo.uploaded && admin && <button type="button" className="gallery-delete-button" onClick={() => onDelete(photo)}><Trash2 size={13}/> Usuń zdjęcie</button>}
      </article>)}
    </div>
    {activeIndex !== null && gallery[activeIndex] && <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Podgląd zdjęcia" onMouseDown={event => { if (event.target === event.currentTarget) setActiveIndex(null); }}>
      <button type="button" className="gallery-close" onClick={() => setActiveIndex(null)} aria-label="Zamknij">×</button>
      {gallery.length > 1 && <button type="button" className="gallery-arrow gallery-prev" onClick={() => setActiveIndex(index => (index - 1 + gallery.length) % gallery.length)} aria-label="Poprzednie zdjęcie">‹</button>}
      <figure className="gallery-viewer"><img src={gallery[activeIndex].src} alt={gallery[activeIndex].alt}/><figcaption>{gallery[activeIndex].caption}</figcaption></figure>
      {gallery.length > 1 && <button type="button" className="gallery-arrow gallery-next" onClick={() => setActiveIndex(index => (index + 1) % gallery.length)} aria-label="Następne zdjęcie">›</button>}
    </div>}

    <div className="palette-grid">{PALETTE.map(color => <article className="palette-card" key={color.hex}><div className="swatch" style={{ background: color.hex }}/><div><b>{color.name}</b><code>{color.hex}</code><span>{color.share}</span><p>{color.usage}</p></div></article>)}</div>
    <div className="panel principles"><div className="eyebrow">ZASADY DOBORU</div><h3>60 / 30 / 10 — prosta proporcja kolorów</h3><ul><li>Beż i krem są spokojnym tłem ścian i dużych płaszczyzn.</li><li>Ciemne drewno równoważy zieleń i daje wnętrzu ciężar.</li><li>Fronty dolne kuchni: ciemna zieleń; górne: beż; blat: orzech.</li><li>AGD najlepiej ukryć za frontami lub wybrać czarne. Kremowa lodówka retro może być widocznym akcentem.</li><li>Światło ciepłe: 2700–3000 K. W łazience wymagane oprawy o odpowiedniej klasie IP.</li></ul></div>
  </div>;
}

function PurchaseModal({ item, setItem, onSubmit, onClose, busy, onLookup, lookupBusy }) {
  const field = (label, key, type = 'text') => <label>{label}<input type={type} value={item[key] ?? ''} step={type === 'number' ? '0.01' : undefined} onChange={e => setItem({ ...item, [key]: type === 'number' ? Number(e.target.value) : e.target.value })}/></label>;
  return <div className="modal-backdrop" onClick={onClose}><form className="modal wide-modal" onSubmit={onSubmit} onClick={e => e.stopPropagation()}><button type="button" className="modal-x" onClick={onClose}><X/></button><div className="eyebrow">ZAKUPY / EDYCJA</div><h2>{item.id ? 'Edytuj pozycję' : 'Dodaj pozycję'}</h2>{field('Nazwa produktu','name')}
    <div className="form-two">{field('Kategoria','category')}{field('Pomieszczenie','room')}</div><div className="form-three">{field('Ilość','quantity','number')}{field('Jednostka','unit')}{field('Cena za jednostkę (zł)','unit_price','number')}</div>
    <div className="form-two">{field('Sklep / dostawca','vendor')}{field('Źródło ceny','price_source')}</div>
    <label>Link do produktu — wklej adres z przeglądarki<input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://sklep.pl/produkt…" value={item.link || ''} onChange={e => setItem({ ...item, link: e.target.value })}/><small>Wklej link, a AI spróbuje odczytać nazwę produktu, sklep i cenę z karty produktu.</small></label>
    <button type="button" className="outline-btn" style={{ width: '100%', justifyContent: 'center', margin: '2px 0 12px' }} disabled={lookupBusy || !String(item.link || '').trim()} onClick={() => onLookup(item)}><Sparkles size={15}/>{lookupBusy ? 'AI analizuje stronę produktu…' : 'Rozpoznaj produkt przez AI'}</button>
    <label>Kolor / styl / uwagi<textarea value={item.notes || ''} onChange={e => setItem({ ...item, notes: e.target.value })}/></label>
    <label className="toggle-label"><input type="checkbox" checked={item.include_in_budget !== false} onChange={e => setItem({ ...item, include_in_budget: e.target.checked })}/> Wliczaj do sumy budżetu</label>
    <label className="toggle-label"><input type="checkbox" checked={!!item.purchased} onChange={e => setItem({ ...item, purchased: e.target.checked })}/> Oznacz jako kupione</label>
    <div className="modal-total">Wartość pozycji: <b>{currency(Number(item.quantity || 0) * Number(item.unit_price || 0))}</b></div><button className="primary-btn full" disabled={busy}><Save size={15}/>{busy ? 'Zapisywanie…' : 'Zapisz pozycję'}</button></form></div>;
}

function InventoryModal({ item, setItem, onSubmit, onClose, busy }) {
  const field = (label, key, type = 'text') => <label>{label}<input type={type} value={item[key] ?? ''} onChange={e => setItem({ ...item, [key]: type === 'number' ? Number(e.target.value) : e.target.value })}/></label>;
  return <div className="modal-backdrop" onClick={onClose}><form className="modal wide-modal" onSubmit={onSubmit} onClick={e => e.stopPropagation()}><button type="button" className="modal-x" onClick={onClose}><X/></button><div className="eyebrow">WYMIARY / EDYCJA</div><h2>{item.id ? 'Edytuj element' : 'Dodaj element'}</h2>{field('Nazwa','name')}{field('Lokalizacja','room')}<div className="form-two">{field('Szerokość × głębokość','dimensions')}{field('Proponowana wysokość','height')}</div>{field('Cena orientacyjna (zł)','price','number')}<label>Link do produktu — wklej adres z przeglądarki<input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://sklep.pl/produkt…" value={item.link || ''} onChange={e => setItem({ ...item, link: e.target.value })}/><small>Adres musi zaczynać się od https:// lub http://; brakujący https:// dodamy automatycznie.</small></label><label>Uwagi<textarea value={item.notes || ''} onChange={e => setItem({ ...item, notes: e.target.value })}/></label><button className="primary-btn full" disabled={busy}><Save size={15}/>{busy ? 'Zapisywanie…' : 'Zapisz element'}</button></form></div>;
}

function SettingsModal({ settings, setSettings, onSubmit, onClose, busy }) {
  const edit = (key, value) => setSettings(prev => ({ ...prev, [key]: value }));
  return <div className="modal-backdrop" onClick={onClose}><form className="modal" onSubmit={onSubmit} onClick={e => e.stopPropagation()}><button type="button" className="modal-x" onClick={onClose}><X/></button><div className="eyebrow">USTAWIENIA PROJEKTU</div><h2>Budżet i założenia</h2><label>Limit budżetu (zł)<input type="number" step="100" value={settings.budget_limit} onChange={e => edit('budget_limit', Number(e.target.value))}/></label><label>Rezerwa (%)<input type="number" min="0" max="100" step="1" value={Number(settings.reserve_rate) * 100} onChange={e => edit('reserve_rate', Number(e.target.value) / 100)}/></label><label>Założona wysokość pomieszczeń (m)<input type="number" step="0.01" value={settings.room_height_m} onChange={e => edit('room_height_m', Number(e.target.value))}/></label><p className="fine-print">Zmiana limitu i rezerwy wpływa na podsumowanie finansowe. Dane lokalu i historyczny szacunek są zachowane jako informacja źródłowa.</p><button className="primary-btn full" disabled={busy}><Save size={15}/>{busy ? 'Zapisywanie…' : 'Zapisz ustawienia'}</button></form></div>;
}

createRoot(document.getElementById('root')).render(<App/>);
