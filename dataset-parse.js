// dataset-parse.js
// Turns the Dataset Search results page into plain objects.
// No Chrome APIs here, so it can be tested in Node. Needs CONFIG (config.js).

// Walk an array by a list of indexes, e.g. at(entry, [36, 0, 1]). Returns null if anything is missing.
function dsAt(obj, path) {
  let cur = obj;
  for (let i = 0; i < path.length; i++) {
    if (!Array.isArray(cur)) return null;
    cur = cur[path[i]];
    if (cur === undefined || cur === null) return null;
  }
  return cur;
}

function dsText(html) {
  return String(html || '')
    .replace(/<(br|\/p|\/h\d|\/li)\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

// "zip(12920478475 bytes)" -> "zip"
function dsFormatWord(s) {
  const m = String(s || '').toLowerCase().match(/^[a-z0-9+.-]+/);
  return m ? m[0] : '';
}

// A licence URL -> a short name. Unknown URLs are returned as they are.
function dsLicenseFromUrl(url) {
  const u = String(url || '');
  if (!u) return '';
  let m = u.match(/creativecommons\.org\/publicdomain\/zero\/([\d.]+)/i);
  if (m) return 'CC0 ' + m[1];
  m = u.match(/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)/i);
  if (m) return 'CC ' + m[1].toUpperCase() + ' ' + m[2];
  m = u.match(/choosealicense\.com\/licenses\/([^/]+)/i);
  if (m) return m[1];
  return u;
}

// Pull the JSON out of the page's <script> texts. scripts = array of strings.
function findDatasetPayload(scripts) {
  for (let i = 0; i < scripts.length; i++) {
    const t = scripts[i];
    if (t.indexOf('AF_initDataCallback') === -1 || t.indexOf("key: 'ds:0'") === -1) continue;
    const m = t.match(/AF_initDataCallback\(\{key:\s*'ds:0'[\s\S]*?data:([\s\S]*?),\s*sideChannel:/);
    if (!m) continue;
    try { return JSON.parse(m[1]); } catch (e) { /* try the next script */ }
  }
  return null;
}

// One payload entry -> a dataset object (or null if it has no title).
function datasetFromEntry(entry) {
  const P = CONFIG.DATASET.PAYLOAD;
  const d = Array.isArray(entry) ? entry[2] : null;
  if (!Array.isArray(d)) return null;
  const str = function (path) { const v = dsAt(d, path); return typeof v === 'string' ? v : ''; };

  const title = dsText(str(P.title) || str(P.altTitle) || str(P.displayTitle));
  if (!title) return null;

  let provider = str(P.providerName) || str(P.providerDomain) || str(P.providerHost);
  provider = dsText(provider).replace(/^www\./, '');

  const url = (str(P.providerUrl) || String(entry[4] || str(P.pageUrl))).replace(/#.*$/, '');

  // Formats: the format field, each file entry, and well-known format words among the tags.
  const formats = [];
  const addFormat = function (f) { f = dsFormatWord(f); if (f && formats.indexOf(f) === -1) formats.push(f); };
  addFormat(str(P.format));
  (dsAt(d, P.files) || []).forEach(function (f) { if (typeof f === 'string') addFormat(f); });
  const tags = (dsAt(d, P.tags) || []).filter(function (t) { return typeof t === 'string'; });
  tags.forEach(function (t) { if (CONFIG.DATASET.FORMAT_WORDS.indexOf(t.toLowerCase()) !== -1) addFormat(t); });

  // Licence: a licence URL if there is one, otherwise a licence-looking tag.
  let license = dsLicenseFromUrl(str(P.licenseUrl));
  if (!license) {
    const tag = tags.filter(function (t) { return CONFIG.DATASET.LICENSE_WORDS.test(t); })[0];
    license = tag || '';
  }

  let description = dsText(str(P.description));
  if (description.length > CONFIG.DATASET.DESCRIPTION_MAX) {
    description = description.slice(0, CONFIG.DATASET.DESCRIPTION_MAX).replace(/\s+\S*$/, '') + '...';
  }

  return {
    title: title,
    provider: provider,
    date: str(P.date),
    formats: formats.join('; '),
    license: license,
    description: description,
    url: url,
    doc_id: typeof entry[3] === 'string' ? entry[3] : ''
  };
}

// payload -> array of dataset objects, in page order.
function datasetsFromPayload(payload) {
  const list = payload && Array.isArray(payload[1]) ? payload[1] : [];
  return list.map(datasetFromEntry).filter(Boolean);
}

// Is this dataset hosted on one of the allowed sites? sites = array of domains.
// Checks the dataset's URL, and the provider name when there is no URL.
function datasetAllowed(item, sites) {
  const domains = (sites || []).map(function (s) { return String(s).trim().toLowerCase(); }).filter(Boolean);
  if (domains.length === 0) return true;
  let host = '';
  try { host = new URL(item.url).hostname.toLowerCase(); } catch (e) { host = String(item.provider || '').toLowerCase(); }
  host = host.replace(/^www\./, '');
  return domains.some(function (d) { return host === d || host.endsWith('.' + d); });
}
