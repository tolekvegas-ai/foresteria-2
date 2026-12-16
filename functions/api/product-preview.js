const IMAGE_KEYS = ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'];
const MAX_HTML_BYTES = 2_500_000;

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });
}

function decodeEntities(value = '') {
  return String(value)
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => {
      const point = Number(code);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    })
    .replace(/&#x([\da-f]+);/gi, (_, code) => {
      const point = Number.parseInt(code, 16);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    })
    .trim();
}

function attributes(tag) {
  const result = {};
  const matcher = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match;
  while ((match = matcher.exec(tag))) {
    result[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return result;
}

function isBlockedHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.test') || host.endsWith('.invalid')) return true;
  // Reject IP literals rather than risk fetching a private or link-local address.
  if (host.includes(':') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (!host.includes('.') || host.length > 253) return true;
  return false;
}

function safeHttpUrl(value, base) {
  let url;
  try { url = base ? new URL(value, base) : new URL(value); }
  catch { throw Object.assign(new Error('Wklej prawidłowy link do produktu.'), { status: 400 }); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || isBlockedHost(url.hostname)) {
    throw Object.assign(new Error('Ten adres nie jest dozwolonym publicznym adresem strony produktu.'), { status: 400 });
  }
  if (url.port && !['80', '443'].includes(url.port)) {
    throw Object.assign(new Error('Link produktu używa niedozwolonego portu.'), { status: 400 });
  }
  url.hash = '';
  return url;
}

async function verifyAdmin(request, env) {
  const token = (request.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw Object.assign(new Error('Zaloguj się jako administrator.'), { status: 401 });

  const supabaseUrl = String(env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const supabaseKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw Object.assign(new Error('Cloudflare nie widzi zmiennych SUPABASE_URL i SUPABASE_ANON_KEY.'), { status: 500 });
  }

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: supabaseKey, authorization: `Bearer ${token}` }
  });
  const user = await userResponse.json().catch(() => ({}));
  if (!userResponse.ok || !user.id) {
    throw Object.assign(new Error('Sesja logowania wygasła. Zaloguj się ponownie.'), { status: 401 });
  }

  const profileUrl = new URL(`${supabaseUrl}/rest/v1/profiles`);
  profileUrl.searchParams.set('id', `eq.${user.id}`);
  profileUrl.searchParams.set('select', 'is_admin');
  const profileResponse = await fetch(profileUrl, {
    headers: { apikey: supabaseKey, authorization: `Bearer ${token}` }
  });
  const profile = await profileResponse.json().catch(() => []);
  if (!profileResponse.ok) throw Object.assign(new Error('Nie udało się potwierdzić roli administratora.'), { status: 502 });
  if (!Array.isArray(profile) || profile[0]?.is_admin !== true) {
    throw Object.assign(new Error('Pobieranie miniatur jest dostępne tylko dla administratora.'), { status: 403 });
  }
}

async function fetchProductHtml(initialUrl) {
  let current = safeHttpUrl(initialUrl);
  const redirectStatuses = new Set([301, 302, 303, 307, 308]);

  for (let hop = 0; hop <= 4; hop += 1) {
    const response = await fetch(current.href, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(12_000),
      headers: {
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'accept-language': 'pl-PL,pl;q=0.9,en;q=0.7',
        'user-agent': 'Mozilla/5.0 (compatible; ForesteriaProductPreview/1.0; +https://foresteria.pages.dev)'
      }
    });

    if (redirectStatuses.has(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw Object.assign(new Error('Sklep przekierował stronę bez podania adresu docelowego.'), { status: 422 });
      current = safeHttpUrl(location, current);
      continue;
    }

    if (response.status === 401 || response.status === 403) {
      throw Object.assign(new Error('Sklep blokuje automatyczne pobieranie zdjęcia (HTTP 403). Możesz dodać zdjęcie ręcznie.'), { status: 422 });
    }
    if (!response.ok) {
      throw Object.assign(new Error(`Sklep odpowiedział kodem HTTP ${response.status}.`), { status: 422 });
    }

    const contentType = response.headers.get('content-type') || '';
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      throw Object.assign(new Error('Podany link nie prowadzi do strony produktu w formacie HTML.'), { status: 422 });
    }
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > MAX_HTML_BYTES) {
      throw Object.assign(new Error('Strona sklepu jest zbyt duża do analizy.'), { status: 413 });
    }
    const html = await response.text();
    if (new TextEncoder().encode(html).byteLength > MAX_HTML_BYTES) {
      throw Object.assign(new Error('Strona sklepu jest zbyt duża do analizy.'), { status: 413 });
    }
    return { html, finalUrl: current.href };
  }

  throw Object.assign(new Error('Zbyt wiele przekierowań strony produktu.'), { status: 422 });
}

function findJsonLdImages(html) {
  const images = [];
  const scripts = html.match(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];

  const visit = value => {
    if (!value) return;
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (typeof value !== 'object') return;
    for (const key of ['image', 'thumbnailUrl', 'contentUrl']) {
      const entry = value[key];
      if (typeof entry === 'string') images.push(entry);
      else if (Array.isArray(entry)) entry.forEach(item => {
        if (typeof item === 'string') images.push(item);
        else if (item && typeof item === 'object') visit(item);
      });
      else if (entry && typeof entry === 'object') visit(entry);
    }
    // Product/Offer subobjects may nest image metadata.
    for (const [key, nested] of Object.entries(value)) {
      if (!['image', 'thumbnailUrl', 'contentUrl'].includes(key) && nested && typeof nested === 'object') visit(nested);
    }
  };

  for (const script of scripts) {
    const body = script.replace(/^<script\b[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
    try { visit(JSON.parse(body)); } catch { /* malformed JSON-LD is ignored */ }
  }
  return images;
}

function extractMetadata(html, pageUrl) {
  const meta = {};
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = attributes(tag);
    const key = String(attrs.property || attrs.name || attrs.itemprop || '').toLowerCase();
    if (key && attrs.content && !meta[key]) meta[key] = attrs.content;
  }

  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const attrs = attributes(tag);
    if (/image_src/i.test(attrs.rel || '') && attrs.href) meta.image_src = attrs.href;
  }

  const title = meta['og:title'] || meta['twitter:title'] || meta['name'] || decodeEntities(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  const siteName = meta['og:site_name'] || new URL(pageUrl).hostname.replace(/^www\./, '');
  const candidates = [
    ...IMAGE_KEYS.map(key => meta[key]).filter(Boolean),
    meta.image_src,
    meta['itemprop:image'],
    ...findJsonLdImages(html)
  ].filter(Boolean);

  let imageUrl = null;
  for (const candidate of candidates) {
    try {
      const parsed = safeHttpUrl(candidate, pageUrl);
      imageUrl = parsed.href;
      break;
    } catch { /* try the next image candidate */ }
  }

  return { title: decodeEntities(title).slice(0, 240), siteName: decodeEntities(siteName).slice(0, 120), imageUrl };
}

export async function onRequestGet({ env }) {
  return json(200, {
    ok: true,
    function: 'foresteria-product-preview',
    configured: {
      supabaseUrl: Boolean(env.SUPABASE_URL || env.VITE_SUPABASE_URL),
      supabaseKey: Boolean(env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY)
    }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    await verifyAdmin(request, env);
    const body = await request.json().catch(() => ({}));
    const rawUrl = String(body.url || '').trim();
    if (!rawUrl) return json(400, { ok: false, error: 'Wklej link do produktu.' });

    const safeUrl = safeHttpUrl(rawUrl);
    const { html, finalUrl } = await fetchProductHtml(safeUrl.href);
    const metadata = extractMetadata(html, finalUrl);
    if (!metadata.imageUrl) {
      return json(422, {
        ok: false,
        error: 'Nie znaleziono zdjęcia produktu w metadanych strony. Sklep może blokować pobieranie albo nie udostępniać miniaturki.'
      });
    }

    return json(200, {
      ok: true,
      image_url: metadata.imageUrl,
      title: metadata.title || null,
      vendor: metadata.siteName,
      link: finalUrl,
      source: 'og:image / Twitter Card / JSON-LD'
    });
  } catch (error) {
    return json(error?.status || 500, {
      ok: false,
      error: error?.message || 'Nie udało się pobrać miniaturki produktu.',
      code: error?.status === 401 ? 'LOGIN_REQUIRED' : error?.status === 403 ? 'NOT_ADMIN' : 'PRODUCT_PREVIEW_FAILED'
    });
  }
}
