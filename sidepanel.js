// sidepanel.js
// The side panel collects input, shows progress and results, and builds export files.
// The real work happens in background.js, which keeps going when the panel is closed.

const $ = function (id) { return document.getElementById(id); };
const PAGE_SIZE = 50;     // papers per page in the panel (exports follow the filters)
let resultsPage = 1;      // current page of the results list (1-based)
let pagedRun = null;      // run the current page belongs to, so a new run starts at page 1
let currentRun = null;    // latest copy of the run state from chrome.storage.local
let shownKey = '';        // remembers what the results list currently shows

// Search and filters for the results list. The exports follow them too.
const filters = {
  terms: [], draft: '', any: false,                          // words typed in the search box
  type: 'all', from: null, to: null, pdf: false,              // papers
  sort: 'rank',
  sets: {                                                     // multi-select dropdowns (empty = no filter)
    pQueries: new Set(), venues: new Set(),
    dQueries: new Set(), formats: new Set(), licenses: new Set(), providers: new Set()
  }
};
let view = 'papers';      // which kind of result the Results tab shows: 'papers' or 'datasets'

function isDataset(r) { return r.source === 'dataset'; }
function isPaper(r) { return r.source !== 'dataset'; }

// Values used by the dropdowns (and by the filter) for one row.
function formatsOf(r) { return r.formats ? r.formats.split('; ') : []; }
function licenseOf(r) { return r.license || 'Not stated'; }
function providerOf(r) { return r.provider || 'Unknown'; }
function venueOf(r) { return r.venue || 'Unknown'; }

const hayCache = new WeakMap();
function haystack(r) {
  let h = hayCache.get(r);
  if (!h) {
    h = [r.title, r.authors, r.venue, r.year, r.snippet, r.provider, r.date, r.formats, r.license,
         r.description, (r.matched_queries || []).join(' ')].join(' ').toLowerCase();
    hayCache.set(r, h);
  }
  return h;
}

function activeTerms() {
  const d = filters.draft.trim();
  return d ? filters.terms.concat(d) : filters.terms;
}

function passTerms(r) {
  const terms = activeTerms();
  if (!terms.length) return true;
  const h = haystack(r);
  const test = function (t) { return h.indexOf(t.toLowerCase()) !== -1; };
  return filters.any ? terms.some(test) : terms.every(test);
}

function overlaps(set, values) {
  return set.size === 0 || values.some(function (v) { return set.has(v); });
}

function applyFilters(rows) {
  const S = filters.sets;
  return rows.filter(function (p) {
    if (!passTerms(p)) return false;
    if (isDataset(p)) {
      return overlaps(S.dQueries, p.matched_queries || []) && overlaps(S.formats, formatsOf(p)) &&
             overlaps(S.licenses, [licenseOf(p)]) && overlaps(S.providers, [providerOf(p)]);
    }
    if (filters.type === 'survey' && !p.is_survey) return false;
    if (filters.type === 'research' && p.is_survey) return false;
    if (filters.pdf && !p.pdf_link) return false;
    const y = parseInt(p.year, 10);
    if (filters.from && !(y >= filters.from)) return false;
    if (filters.to && !(y <= filters.to)) return false;
    return overlaps(S.pQueries, p.matched_queries || []) && overlaps(S.venues, [venueOf(p)]);
  });
}

function sortRows(rows) {
  if (filters.sort === 'rank') return rows;
  const copy = rows.slice();
  const dateKey = function (r) { return isDataset(r) ? (Date.parse(r.date) || 0) : (parseInt(r.year, 10) || 0); };
  if (filters.sort === 'newest') copy.sort(function (a, b) { return dateKey(b) - dateKey(a); });
  else if (filters.sort === 'cited') copy.sort(function (a, b) { return (Number(b.cited_by) || 0) - (Number(a.cited_by) || 0); });
  else if (filters.sort === 'title') copy.sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); });
  return copy;
}

function filterSig() {
  const S = filters.sets;
  return JSON.stringify([filters.terms, filters.draft, filters.any, filters.type, filters.from, filters.to, filters.pdf, filters.sort,
    Object.keys(S).map(function (k) { return Array.from(S[k]).sort(); })]);
}

function hasActiveFilters() {
  const S = filters.sets;
  return activeTerms().length > 0 || filters.type !== 'all' || !!filters.from || !!filters.to || filters.pdf ||
    Object.keys(S).some(function (k) { return S[k].size > 0; });
}

// How many dropdown or paper filters are on (search words are visible on their own).
function activeFilterCount() {
  const S = filters.sets;
  return (filters.type !== 'all' ? 1 : 0) + (filters.from ? 1 : 0) + (filters.to ? 1 : 0) + (filters.pdf ? 1 : 0) +
    Object.keys(S).filter(function (k) { return S[k].size > 0; }).length;
}

function isActive() {
  return !!currentRun && (currentRun.status === 'running' || currentRun.status === 'paused');
}

// ---------- queries: typing, importing, templates ----------

function getQueries() {
  return cleanQueryList($('queries').value.split(/\r?\n/));
}

function renderCount() {
  const n = getQueries().length;
  $('count').textContent = n + (n === 1 ? ' query' : ' queries');
  $('cnt-search').textContent = n ? String(n) : '';
  updateModeUi();
  updateControls();
}

function getMode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

// Show only the settings that matter for the chosen mode, and estimate the size of the run.
function updateModeUi() {
  const mode = getMode();
  $('paperSettings').hidden = mode === 'datasets';
  $('datasetSettings').hidden = mode === 'papers';
  $('siteDetails').hidden = !$('onlySites').checked;
  const per = Number(document.querySelector('input[name="perQuery"]:checked').value);
  const n = getQueries().length;
  const pages = (mode === 'datasets' ? 0 : (per === 20 ? 2 : 1)) + (mode === 'papers' ? 0 : 1);
  const jobs = n * pages;
  const avg = ((Number($('waitMin').value) || 0) + (Number($('waitMax').value) || 0)) / 2;
  const mins = Math.round(jobs * avg / 60);
  $('modeNote').textContent = n
    ? jobs + ' page loads, one at a time with a pause between them' + (mins ? ' (about ' + mins + ' min).' : '.')
    : 'Searches run one at a time, with a random pause between page loads.';
}

// Keep what you typed, so closing the panel never loses it.
function saveDraft() {
  chrome.storage.local.set({ draft: {
    text: $('queries').value,
    mode: getMode(),
    onlySites: $('onlySites').checked,
    sites: $('sites').value,
    onError: $('onError').value,
    perQuery: getOptions().perQuery,
    yearFrom: $('yearFrom').value,
    waitMin: $('waitMin').value,
    waitMax: $('waitMax').value
  } });
}

$('queries').addEventListener('input', function () { renderCount(); saveDraft(); });
['yearFrom', 'waitMin', 'waitMax', 'per10', 'per20', 'modePapers', 'modeDatasets', 'modeBoth', 'onlySites', 'onError'].forEach(function (id) {
  $(id).addEventListener('change', function () { updateModeUi(); saveDraft(); });
});
$('sites').addEventListener('input', saveDraft);

// Read an uploaded file (CSV, TXT or Excel) and put its queries in the text box.
async function importFile(file) {
  if (!file) return;
  try {
    let queries;
    if (/\.xlsx?$/i.test(file.name)) {
      const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const name = book.SheetNames.indexOf('Queries') >= 0 ? 'Queries' : book.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: '' });
      queries = queriesFromRows(rows);
    } else {
      queries = parseQueryFile(await file.text(), file.name);   // File.text() reads UTF-8
    }
    if (queries.length === 0) {
      $('fileInfo').textContent = 'No queries found in ' + file.name + '. Put them in a column headed "query".';
      return;
    }
    $('queries').value = queries.join('\n');
    $('fileInfo').textContent = 'Imported ' + queries.length + ' queries from ' + file.name + '. You can still edit them above.';
    renderCount();
    saveDraft();
  } catch (e) {
    $('fileInfo').textContent = 'Could not read ' + file.name + '. Try saving it as CSV.';
  }
}

$('file').addEventListener('change', function () { importFile($('file').files[0]); $('file').value = ''; });
$('drop').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); }
});
['dragenter', 'dragover'].forEach(function (ev) {
  $('drop').addEventListener(ev, function (e) { e.preventDefault(); $('drop').classList.add('over'); });
});
['dragleave', 'drop'].forEach(function (ev) {
  $('drop').addEventListener(ev, function () { $('drop').classList.remove('over'); });
});
$('drop').addEventListener('drop', function (e) {
  e.preventDefault();
  importFile(e.dataTransfer.files[0]);
});

// The template people fill in. The "query" column is the one that matters.
const TEMPLATE_ROWS = [
  ['topic', 'query'],
  ['Example: edge AI', '"edge AI" OR "TinyML" quantization microcontroller -survey'],
  ['Example: exact phrase', 'intitle:"retrieval-augmented generation" chatbot evaluation'],
  ['Example: quantum computing', '"quantum computing" OR "quantum error correction" benchmark -survey']
];

$('tplXlsx').addEventListener('click', function () {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(TEMPLATE_ROWS);
  sheet['!cols'] = [{ wch: 24 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(book, sheet, 'Queries');
  const help = XLSX.utils.aoa_to_sheet([
    ['How to use this sheet'],
    ['1. Delete the example rows on the Queries sheet and add one search per row in the "query" column.'],
    ['2. The "topic" column is only for your own notes. It is ignored.'],
    ['3. Save the file, open Research Discovery Collector and drop the file onto the import box.'],
    ['Search tips (Scholar): a space means AND. Write OR in capitals. Use "quotes" for an exact phrase, -word to exclude a word, intitle: for titles only. Dataset Search works best with plain keywords.']
  ]);
  help['!cols'] = [{ wch: 110 }];
  XLSX.utils.book_append_sheet(book, help, 'How to use');
  const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
           'research-queries-template.xlsx');
});

$('tplCsv').addEventListener('click', function () {
  const text = TEMPLATE_ROWS.map(function (r) { return r.map(csvEscape).join(','); }).join('\r\n');
  download(new Blob([String.fromCharCode(0xFEFF) + text], { type: 'text/csv;charset=utf-8' }),
           'research-queries-template.csv');
});

// ---------- settings ----------

function loadDefaults() {
  const dm = CONFIG.DEFAULTS.mode;
  $('mode' + dm.charAt(0).toUpperCase() + dm.slice(1)).checked = true;
  $('onlySites').checked = CONFIG.DEFAULTS.onlyResearchSites;
  $('onError').value = CONFIG.DEFAULTS.onError;
  $('sites').value = CONFIG.DATASET.DEFAULT_SITES.join('\n');
  $('per' + CONFIG.DEFAULTS.perQuery).checked = true;
  $('yearFrom').value = CONFIG.DEFAULTS.yearFrom;
  $('waitMin').value = CONFIG.DEFAULTS.waitMin;
  $('waitMax').value = CONFIG.DEFAULTS.waitMax;
}

async function loadDraft() {
  const data = await chrome.storage.local.get('draft');
  const d = data.draft;
  if (!d) return;
  $('queries').value = d.text || '';
  if (typeof d.onlySites === 'boolean') $('onlySites').checked = d.onlySites;
  if (typeof d.sites === 'string') $('sites').value = d.sites;
  if (d.onError === 'skip' || d.onError === 'pause') $('onError').value = d.onError;
  if (CONFIG.MODES.indexOf(d.mode) !== -1) $('mode' + d.mode.charAt(0).toUpperCase() + d.mode.slice(1)).checked = true;
  if (d.perQuery === 10 || d.perQuery === 20) $('per' + d.perQuery).checked = true;
  if (d.yearFrom !== undefined) $('yearFrom').value = d.yearFrom;
  if (d.waitMin) $('waitMin').value = d.waitMin;
  if (d.waitMax) $('waitMax').value = d.waitMax;
}

function getOptions() {
  return {
    mode: getMode(),
    onError: $('onError').value,
    onlyResearchSites: $('onlySites').checked,
    sites: $('sites').value.split(/\r?\n/),
    perQuery: Number(document.querySelector('input[name="perQuery"]:checked').value),
    yearFrom: Number($('yearFrom').value) || '',
    waitMin: Number($('waitMin').value),
    waitMax: Number($('waitMax').value)
  };
}

// ---------- run controls ----------

function send(type, extra) {
  return chrome.runtime.sendMessage(Object.assign({ type: type }, extra || {}));
}

async function startRun() {
  const queries = getQueries();
  const options = getOptions();
  if (queries.length === 0) { $('fileInfo').textContent = 'Add at least one query first.'; return; }
  if (!(options.waitMin >= 5) || options.waitMax < options.waitMin) {
    $('fileInfo').textContent = 'Wait time: the shortest wait must be at least 5 seconds and not longer than the longest.';
    return;
  }
  if (currentRun && currentRun.results && currentRun.results.length > 0 &&
      !confirm('Starting again replaces the results you have now. Export them first if you need them. Continue?')) {
    return;
  }
  await send('START', { queries: queries, options: options });
  showTab('progress');
}

// While a run is active the inputs are locked (read-only), not hidden.
function setLocked(locked) {
  ['queries', 'file', 'yearFrom', 'waitMin', 'waitMax', 'per10', 'per20', 'modePapers', 'modeDatasets', 'modeBoth', 'onlySites', 'sites', 'onError'].forEach(function (id) { $(id).disabled = locked; });
  $('drop').classList.toggle('disabled', locked);
  $('modeNote').hidden = locked;
  $('lockNote').hidden = !locked;
}

// ---------- tabs ----------

const TABS = ['search', 'progress', 'results'];
let lastProblem = null;

let currentTab = 'search';

function showTab(name, focus) {
  currentTab = name;
  TABS.forEach(function (t) {
    const on = t === name;
    $('tab-' + t).setAttribute('aria-selected', String(on));
    $('tab-' + t).tabIndex = on ? 0 : -1;
    $('panel-' + t).hidden = !on;
  });
  if (focus) $('tab-' + name).focus();
  if (typeof updateControls === 'function') updateControls();
}

TABS.forEach(function (t, i) {
  $('tab-' + t).addEventListener('click', function () { showTab(t); });
  // Arrow keys, Home and End move between tabs, as people expect from tab bars.
  $('tab-' + t).addEventListener('keydown', function (e) {
    let next = null;
    if (e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length];
    if (e.key === 'ArrowLeft') next = TABS[(i + TABS.length - 1) % TABS.length];
    if (e.key === 'Home') next = TABS[0];
    if (e.key === 'End') next = TABS[TABS.length - 1];
    if (next) { e.preventDefault(); showTab(next, true); }
  });
});

$('primary').addEventListener('click', function () {
  const s = currentRun ? currentRun.status : 'idle';
  if (s === 'running') send('PAUSE');
  else if (s === 'paused') send('RESUME');
  else if (finishedWithResults()) {
    // After a run: Progress tab -> Results; Results tab -> back to Searches for a new run.
    if (currentTab === 'progress') showTab('results'); else showTab('search');
  } else startRun();
});
$('skip').addEventListener('click', function () { send('SKIP'); });
$('stop').addEventListener('click', function () { send('STOP'); });

// Clearing needs two clicks so nobody wipes results by accident.
let clearTimer = null;
function disarmClear() {
  clearTimeout(clearTimer);
  $('clear').classList.remove('armed');
  $('clear').textContent = 'Clear results';
}
$('clear').addEventListener('click', async function () {
  if (!$('clear').classList.contains('armed')) {
    $('clear').classList.add('armed');
    $('clear').textContent = 'Click again to clear';
    clearTimer = setTimeout(disarmClear, 4000);
    return;
  }
  disarmClear();
  await send('CLEAR');
});

// ---------- drawing the screen ----------

function secondsLeft(run) {
  return run.nextAt ? Math.max(0, Math.round((run.nextAt - Date.now()) / 1000)) : 0;
}

// What to show for one query in the queue: { s: state, label: text }
function queryState(run, qi) {
  const mine = [];
  run.jobs.forEach(function (j, i) { if (j.qi === qi) mine.push(i); });
  const first = mine[0], last = mine[mine.length - 1];
  const query = run.queries[qi];
  const mine2 = run.results.filter(function (r) { return r.query === query; });
  const n = mine2.length;
  const nd = mine2.filter(isDataset).length;
  const plural = function (k, word) { return k + ' ' + word + (k === 1 ? '' : 's'); };
  const countLabel = (nd && nd < n) ? plural(n - nd, 'paper') + ', ' + plural(nd, 'dataset')
    : nd ? plural(nd, 'dataset') : plural(n, 'result');
  const finished = run.status === 'done' || run.status === 'stopped';

  if (run.next > last) {
    return n > 0 ? { s: 'done', label: countLabel } : { s: 'skipped', label: 'Skipped' };
  }
  if (run.next >= first && !finished) {
    if (run.status === 'paused') {
      return run.problem ? { s: 'problem', label: 'Needs you' } : { s: 'active', label: 'Paused' };
    }
    const cur = run.jobs[run.next];
    const what = cur.source === 'dataset' ? 'datasets' : 'page ' + (cur.page + 1);
    if (run.phase === 'loading') return { s: 'active', label: 'Loading ' + what };
    return { s: 'active', label: (cur.source === 'dataset' ? 'Datasets' : 'Page ' + (cur.page + 1)) + ' in ' + secondsLeft(run) + ' s' };
  }
  if (n > 0) return { s: 'done', label: countLabel };
  return { s: 'waiting', label: finished ? 'Not run' : 'Waiting' };
}

// Update the queue in place so scrolling and focus are not lost every second.
function renderQueue(run) {
  const list = $('queue');
  const rebuild = list.children.length !== run.queries.length ||
                  (list.firstChild && list.firstChild.firstChild.title !== run.queries[0]);
  if (rebuild) {
    list.textContent = '';
    run.queries.forEach(function (q) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'q';
      name.textContent = q;            // textContent so queries can't inject HTML
      name.title = q;
      const label = document.createElement('span');
      label.className = 's';
      li.appendChild(name);
      li.appendChild(label);
      list.appendChild(li);
    });
  }
  run.queries.forEach(function (q, qi) {
    const st = queryState(run, qi);
    const li = list.children[qi];
    li.dataset.s = st.s;
    li.lastChild.textContent = st.label;
  });
}

function safeUrl(url) {
  return /^https?:\/\//i.test(url || '') ? url : '';
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// The results list, laid out like a reference list.
function renderResults(rows) {
  const list = $('results');
  list.textContent = '';
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  resultsPage = Math.min(Math.max(1, resultsPage), pages);
  const startIdx = (resultsPage - 1) * PAGE_SIZE;
  rows.slice(startIdx, startIdx + PAGE_SIZE).forEach(function (p) {
    const li = document.createElement('li');
    li.dataset.kind = isDataset(p) ? 'dataset' : 'paper';
    if (isDataset(p)) fillDatasetItem(li, p); else fillPaperItem(li, p);
    list.appendChild(li);
  });
  list.hidden = rows.length === 0;
  $('noMatch').hidden = rows.length > 0;
  $('pager').hidden = rows.length <= PAGE_SIZE;
  $('pageInfo').textContent = 'Page ' + resultsPage + ' of ' + pages;
  $('pagePrev').disabled = resultsPage <= 1;
  $('pageNext').disabled = resultsPage >= pages;
  $('resultsNote').textContent = rows.length > PAGE_SIZE
    ? 'Showing ' + (startIdx + 1) + ' to ' + Math.min(startIdx + PAGE_SIZE, rows.length) + ' of ' + rows.length : '';
}

function titleEl(text, url) {
  const href = safeUrl(url);
  const t = el(href ? 'a' : 'span', 'ref-title', text || '(no title)');
  if (href) { t.href = href; t.target = '_blank'; t.rel = 'noopener noreferrer'; }
  return t;
}

function fillPaperItem(li, p) {
  li.appendChild(titleEl(p.title, p.link));
  const meta = el('div', 'ref-meta');
  if (p.authors) meta.appendChild(el('span', 'who', p.authors));
  if (p.venue) meta.appendChild(el('span', '', p.venue));
  if (p.year) meta.appendChild(el('span', '', p.year));
  li.appendChild(meta);

  const tags = el('div', 'ref-tags');
  if (p.cited_by) tags.appendChild(el('span', '', 'Cited by ' + p.cited_by));
  if (p.is_survey) tags.appendChild(el('span', 'tag survey', 'Survey'));
  if (safeUrl(p.pdf_link)) {
    const t = el('a', 'tag pdf', 'PDF');
    t.href = p.pdf_link; t.target = '_blank'; t.rel = 'noopener noreferrer';
    tags.appendChild(t);
  }
  if ((p.matched_queries || []).length > 1) tags.appendChild(el('span', '', 'Found by ' + p.matched_queries.length + ' queries'));
  li.appendChild(tags);
}

// One dataset: title, provider and date, format and licence tags, short description.
function fillDatasetItem(li, d) {
  li.appendChild(titleEl(d.title, d.url));
  const meta = el('div', 'ref-meta');
  if (d.provider) meta.appendChild(el('span', 'who', d.provider));
  if (d.date) meta.appendChild(el('span', '', d.date));
  li.appendChild(meta);

  const tags = el('div', 'ref-tags');
  formatsOf(d).forEach(function (f) { tags.appendChild(el('span', 'tag fmt', f.toUpperCase())); });
  if (d.license) tags.appendChild(el('span', 'tag', d.license));
  if ((d.matched_queries || []).length > 1) tags.appendChild(el('span', '', 'Found by ' + d.matched_queries.length + ' queries'));
  if (tags.children.length) li.appendChild(tags);

  if (d.description) {
    li.appendChild(el('div', 'ref-desc',
      d.description.length > 240 ? d.description.slice(0, 240).replace(/\s+\S*$/, '') + '...' : d.description));
  }
}

// ---------- search words, dropdown filters, sorting ----------

function renderChips() {
  const host = $('termChips');
  host.textContent = '';
  filters.terms.forEach(function (t, i) {
    const chip = el('span', 'chip');
    chip.appendChild(el('span', '', t));
    const x = el('button', '', '\xd7');
    x.type = 'button';
    x.setAttribute('aria-label', 'Remove ' + t);
    x.addEventListener('click', function () { filters.terms.splice(i, 1); renderChips(); onFilterChange(); });
    chip.appendChild(x);
    host.appendChild(chip);
  });
}

function addTermFromInput() {
  const v = $('termInput').value.trim().replace(/,$/, '').trim();
  if (v && !filters.terms.some(function (t) { return t.toLowerCase() === v.toLowerCase(); })) filters.terms.push(v);
  $('termInput').value = '';
  filters.draft = '';
}

function onFilterChange() {
  resultsPage = 1;
  shownKey = '';
  render();
}

function countBy(rows, valuesOf) {
  const m = new Map();
  rows.forEach(function (r) { valuesOf(r).forEach(function (v) { m.set(v, (m.get(v) || 0) + 1); }); });
  return Array.from(m, function (e) { return { v: e[0], n: e[1] }; })
    .sort(function (a, b) { return b.n - a.n || a.v.localeCompare(b.v); });
}

// One multi-select dropdown (a <details> with a checkbox list). It is only rebuilt when its options change.
function buildMulti(key, label, options) {
  const set = filters.sets[key];
  const opts = options.slice(0, 40);
  set.forEach(function (v) { if (!opts.some(function (o) { return o.v === v; })) opts.push({ v: v, n: 0 }); });

  const host = $('msHost');
  let d = host.querySelector('[data-ms="' + key + '"]');
  if (!d) {
    d = document.createElement('details');
    d.className = 'ms';
    d.dataset.ms = key;
    host.appendChild(d);
  }
  const sig = opts.map(function (o) { return o.v + ':' + o.n; }).join('|');
  if (d.dataset.sig !== sig) {
    d.dataset.sig = sig;
    d.textContent = '';
    const sum = document.createElement('summary');
    sum.appendChild(el('span', 'ms-label', label));
    sum.appendChild(el('span', 'ms-badge'));
    d.appendChild(sum);
    const panel = el('div', 'ms-panel');
    const clear = el('button', 'ms-clear', 'Clear selection');
    clear.type = 'button';
    clear.addEventListener('click', function () {
      set.clear();
      d.querySelectorAll('input').forEach(function (i) { i.checked = false; });
      onFilterChange();
    });
    panel.appendChild(clear);
    if (opts.length === 0) panel.appendChild(el('div', 'ms-none', 'Nothing to pick yet'));
    opts.forEach(function (o) {
      const row = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = set.has(o.v);
      cb.addEventListener('change', function () { if (cb.checked) set.add(o.v); else set.delete(o.v); onFilterChange(); });
      row.appendChild(cb);
      row.appendChild(el('span', 'opt', o.v));
      row.appendChild(el('span', 'n', String(o.n)));
      panel.appendChild(row);
    });
    d.appendChild(panel);
  }
  d.querySelector('.ms-badge').textContent = set.size ? String(set.size) : '';
  d.dataset.on = set.size ? '1' : '';
  d.querySelector('.ms-clear').hidden = set.size === 0;
  return d;
}

const SORTS = {
  papers: [['rank', 'Order found'], ['newest', 'Newest year'], ['cited', 'Most cited'], ['title', 'Title A to Z']],
  datasets: [['rank', 'Order found'], ['newest', 'Newest date'], ['title', 'Title A to Z']]
};
let sortView = '';

function renderFilterUi(papersAll, datasetsAll) {
  const shown = {
    pQueries: view === 'papers', venues: view === 'papers',
    formats: view === 'datasets', licenses: view === 'datasets', providers: view === 'datasets', dQueries: view === 'datasets'
  };
  const defs = {
    formats: ['Format', datasetsAll, formatsOf],
    licenses: ['License', datasetsAll, function (r) { return [licenseOf(r)]; }],
    providers: ['Provider', datasetsAll, function (r) { return [providerOf(r)]; }],
    dQueries: ['Query', datasetsAll, function (r) { return r.matched_queries || []; }],
    pQueries: ['Query', papersAll, function (r) { return r.matched_queries || []; }],
    venues: ['Venue', papersAll, function (r) { return [venueOf(r)]; }]
  };
  Object.keys(defs).forEach(function (k) {
    const d = buildMulti(k, defs[k][0], countBy(defs[k][1], defs[k][2]));
    d.hidden = !shown[k];
  });

  if (sortView !== view) {
    sortView = view;
    const sel = $('sortBy');
    sel.textContent = '';
    SORTS[view].forEach(function (o) {
      const opt = el('option', '', o[1]); opt.value = o[0]; sel.appendChild(opt);
    });
    if (!SORTS[view].some(function (o) { return o[0] === filters.sort; })) filters.sort = 'rank';
    sel.value = filters.sort;
  }
}

function resetFilters() {
  filters.terms = []; filters.draft = ''; filters.type = 'all'; filters.from = null; filters.to = null; filters.pdf = false;
  Object.keys(filters.sets).forEach(function (k) { filters.sets[k].clear(); });
  $('termInput').value = ''; $('fType').value = 'all'; $('fFrom').value = ''; $('fTo').value = ''; $('fPdf').checked = false;
  document.querySelectorAll('.ms input').forEach(function (i) { i.checked = false; });
  renderChips();
  onFilterChange();
}

function render() {
  const run = currentRun;
  const active = isActive();

  // status pill
  let pill = ['idle', 'Ready'];
  if (run) {
    if (run.status === 'running') pill = ['running', 'Running'];
    else if (run.status === 'paused') pill = run.problem ? ['problem', 'Needs you'] : ['paused', 'Paused'];
    else if (run.status === 'done') pill = ['done', 'Finished'];
    else if (run.status === 'stopped') pill = ['paused', 'Stopped'];
  }
  $('pill').dataset.state = pill[0];
  $('pill').textContent = pill[1];

  setLocked(active);
  $('status').hidden = !run;
  $('queueBody').hidden = !run;
  $('queueEmpty').hidden = !!run;

  if (run) {
    const total = run.jobs.length;
    const done = Math.min(run.next, total);
    const pct = run.status === 'done' ? 100 : Math.round(done / total * 100);
    $('barFill').style.width = pct + '%';
    $('bar').setAttribute('aria-valuenow', String(pct));
    $('statusText').textContent = 'Step ' + done + ' of ' + total + ', ' + run.results.length + ' results' +
      (run.ignored ? ' (' + run.ignored + ' off-topic datasets ignored)' : '');
    $('statusEta').textContent = (run.status === 'running' && run.phase === 'waiting' && run.nextAt)
      ? 'Next load in ' + secondsLeft(run) + ' s' : '';

    $('problem').hidden = !run.problem;
    $('problem').textContent = run.problem
      ? run.problem + '. Solve it in the open search tab, then press Resume.' : '';

    renderQueue(run);

    $('failedList').textContent = '';
    run.failed.forEach(function (f) {
      const li = document.createElement('li');
      li.textContent = '"' + f.query + '" (' + (f.source === 'dataset' ? 'datasets' : 'page ' + f.page) + '): ' + f.reason;
      $('failedList').appendChild(li);
    });
  }

  // Results: only rebuild the list when something actually changed.
  const allRows = getExportRows();
  const papersAll = allRows.filter(isPaper);
  const datasetsAll = allRows.filter(isDataset);
  // Show the kind that has results if only one does.
  if (view === 'papers' && papersAll.length === 0 && datasetsAll.length > 0) view = 'datasets';
  if (view === 'datasets' && datasetsAll.length === 0 && papersAll.length > 0) view = 'papers';
  const filteredAll = applyFilters(allRows);        // what the exports use
  const shownAll = view === 'datasets' ? datasetsAll : papersAll;
  const rows = sortRows(filteredAll.filter(view === 'datasets' ? isDataset : isPaper));   // what the list shows

  $('views').hidden = !(papersAll.length && datasetsAll.length);
  ['papers', 'datasets'].forEach(function (v) {
    $('view-' + v).setAttribute('aria-selected', String(v === view));
    $('cnt-v-' + v).textContent = String((v === 'papers' ? papersAll : datasetsAll).length);
  });
  $('paperFilters').hidden = view !== 'papers';
  $('dlRow').hidden = view !== 'papers';
  renderFilterUi(papersAll, datasetsAll);
  $('resultsBody').hidden = allRows.length === 0;
  $('resultsEmpty').hidden = allRows.length > 0;

  const noun = view === 'datasets' ? 'dataset' : 'paper';
  $('resultCount').textContent = shownAll.length + ' unique ' + noun + (shownAll.length === 1 ? '' : 's');
  const filtering = hasActiveFilters();
  $('filterSummary').textContent = filtering ? rows.length + ' of ' + shownAll.length + ' match your search and filters' : '';
  $('resetFilters').hidden = !filtering;
  const nFilters = activeFilterCount();
  $('filterBadge').textContent = nFilters ? String(nFilters) : '';
  $('toggleFilters').dataset.on = nFilters ? '1' : '';
  $('filterSummary').parentElement.hidden = !filtering;

  const pdfCount = rows.filter(function (p) { return isPaper(p) && safeUrl(p.pdf_link); }).length;
  $('dlPdfsLabel').textContent = pdfCount ? 'Download ' + pdfCount + ' PDF' + (pdfCount === 1 ? '' : 's') : 'Download PDFs';
  $('dlPdfs').disabled = pdfCount === 0;
  const fp = filteredAll.filter(isPaper).length, fd = filteredAll.length - fp;
  const split = (papersAll.length && datasetsAll.length) ? ' (' + fp + ' papers, ' + fd + ' datasets)' : '';
  $('exportLabel').textContent = (filteredAll.length === allRows.length ? 'Export all ' + allRows.length : 'Export ' + filteredAll.length + ' matching') + split;

  // Tab labels: small counts, and a red dot on Progress when the run needs you.
  $('cnt-progress').textContent = run ? Math.min(run.next, run.jobs.length) + '/' + run.jobs.length : '';
  $('cnt-results').textContent = allRows.length ? String(allRows.length) : '';
  if (run && run.problem) $('tab-progress').dataset.alert = '1'; else delete $('tab-progress').dataset.alert;
  if (run && run.problem && run.problem !== lastProblem) showTab('progress');   // bring the problem into view
  lastProblem = run ? run.problem : null;
  $('clear').disabled = active;
  $('clear').title = active ? 'Stop the run first' : '';
  if (run && run.startedAt !== pagedRun) { pagedRun = run.startedAt; resultsPage = 1; }
  const key = run ? [run.startedAt, run.results.length, run.status, resultsPage, view, filterSig()].join('|') : 'none';
  if (key !== shownKey) { shownKey = key; renderResults(rows); }

  updateControls();
}

// A finished (or stopped) run that has results: the main button leads to them instead of restarting.
function finishedWithResults() {
  return !!currentRun && (currentRun.status === 'done' || currentRun.status === 'stopped') &&
    getExportRows().length > 0 && currentTab !== 'search';
}

function updateControls() {
  const s = currentRun ? currentRun.status : 'idle';
  const active = isActive();

  const fin = finishedWithResults();
  const label = s === 'running' ? 'Pause' : (s === 'paused' ? 'Resume' :
    fin ? (currentTab === 'results' ? 'New collection' : 'Go to Results') : 'Start collecting');
  $('primaryLabel').textContent = label;
  $('primaryIcon').setAttribute('href', '#i-' + (s === 'running' ? 'pause' : fin ? (currentTab === 'results' ? 'add' : 'arrow') : 'play'));
  $('primary').disabled = !active && !fin && getQueries().length === 0;
  $('skip').hidden = !(s === 'paused' && currentRun.problem);
  $('stop').hidden = !active;

  const has = getFilteredRows().length > 0;
  ['exportJson', 'exportCsv', 'exportXlsx'].forEach(function (id) { $(id).disabled = !has; });
}

async function refresh() {
  const data = await chrome.storage.local.get('run');
  currentRun = data.run || null;
  render();
}

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes.run) {
    currentRun = changes.run.newValue || null;
    render();
  }
});
setInterval(function () { if (currentRun && currentRun.status === 'running') render(); }, 1000); // countdown

// Previous / next page buttons under the results list.
function goToPage(delta) {
  resultsPage += delta;
  shownKey = '';
  render();
  $('results').scrollIntoView({ block: 'start' });
}
$('pagePrev').addEventListener('click', function () { goToPage(-1); });
$('pageNext').addEventListener('click', function () { goToPage(1); });

// Filter controls: any change goes back to page 1.
$('termInput').addEventListener('input', function () {
  if ($('termInput').value.indexOf(',') !== -1) { addTermFromInput(); renderChips(); }
  else filters.draft = $('termInput').value;
  onFilterChange();
});
$('termInput').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); addTermFromInput(); renderChips(); onFilterChange(); }
  else if (e.key === 'Backspace' && !$('termInput').value && filters.terms.length) { filters.terms.pop(); renderChips(); onFilterChange(); }
});
$('termBox').addEventListener('click', function () { $('termInput').focus(); });
$('matchMode').addEventListener('change', function () { filters.any = $('matchMode').value === 'any'; onFilterChange(); });
$('sortBy').addEventListener('change', function () { filters.sort = $('sortBy').value; onFilterChange(); });
['fType', 'fFrom', 'fTo'].forEach(function (id) {
  $(id).addEventListener('input', function () {
    filters.type = $('fType').value;
    filters.from = parseInt($('fFrom').value, 10) || null;
    filters.to = parseInt($('fTo').value, 10) || null;
    onFilterChange();
  });
});
$('fPdf').addEventListener('change', function () { filters.pdf = $('fPdf').checked; onFilterChange(); });
$('resetFilters').addEventListener('click', resetFilters);
$('toggleFilters').addEventListener('click', function () {
  const open = $('filterPanel').hidden;
  $('filterPanel').hidden = !open;
  $('toggleFilters').setAttribute('aria-expanded', String(open));
});
['papers', 'datasets'].forEach(function (v) {
  $('view-' + v).addEventListener('click', function () { view = v; onFilterChange(); });
});

// Close an open dropdown when you click elsewhere or press Escape.
document.addEventListener('click', function (e) {
  document.querySelectorAll('.ms[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') document.querySelectorAll('.ms[open]').forEach(function (d) { d.open = false; });
});

// The side panel's width is set by dragging its edge. For a roomy layout, open the same screen in a tab.
chrome.tabs.getCurrent(function (tab) {
  void chrome.runtime.lastError;
  if (!tab) $('openTab').hidden = false;
});
$('openTab').addEventListener('click', function () { chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') }); });
$('goSearch').addEventListener('click', function () { showTab('search', true); });

// ---------- PDF download (as ZIP files) ----------
// PDFs are fetched in parallel, packed into a ZIP and saved as one file through the normal
// browser download. Works on Windows, macOS, Linux and ChromeOS. Chrome saves into the
// Downloads folder; a web extension cannot pick another folder by itself.
// Fetching from publisher sites needs permission, which is asked for when you press the button.
const ZIP_PREFIX = 'research-pdfs';
const FILE_TIMEOUT_MS = 90000;       // give up on one file after 90 seconds
const PARALLEL = 4;                  // files fetched at the same time
const PART_LIMIT = 800 * 1024 * 1024; // start a new ZIP after about 800 MB (keeps memory use sane, avoids the 4 GB ZIP limit)
const MAX_PER_ZIP = 2000;
const MAX_PDFS_PER_RUN = 200;        // a deliberate limit: this is a study helper, not a mass downloader
// Only the sites that the PDF links point to are requested, never "all sites".
function originsFor(papers) {
  const set = new Set();
  papers.forEach(function (p) { try { set.add(new URL(p.pdf_link).origin + '/*'); } catch (e) { /* ignore bad link */ } });
  return Array.from(set);
}
const dl = { active: false, paused: false, stopped: false, total: 0, done: 0, saved: 0, failed: 0, bytes: 0, stage: '', controllers: new Set() };

// A file name that is valid on Windows, macOS and Linux.
function pdfFileName(p, index) {
  const base = [p.year, p.title].filter(Boolean).join(' - ').normalize('NFC')
    .replace(/[\\/:*?"<>|\x00-\x1F\x7F]/g, ' ').replace(/\s+/g, ' ').trim()
    .slice(0, 100).replace(/[. ]+$/, '') || 'paper';
  return String(index + 1).padStart(3, '0') + ' ' + base + '.pdf';
}

function mb(bytes) { return (bytes / 1048576).toFixed(bytes >= 10485760 ? 0 : 1) + ' MB'; }

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// Fetches one PDF. Returns { ok: true, data } or { ok: false, reason }.
async function fetchPdf(url) {
  const ctrl = new AbortController();
  dl.controllers.add(ctrl);
  const timer = setTimeout(function () { ctrl.abort('timeout'); }, FILE_TIMEOUT_MS);
  try {
    // No cookies are sent: only files that anyone can open without logging in are saved.
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', credentials: 'omit' });
    if (!res.ok) return { ok: false, reason: 'HTTP ' + res.status };
    const data = new Uint8Array(await res.arrayBuffer());
    // Paywalls and login pages come back as HTML. A real PDF has %PDF near the start.
    const head = new TextDecoder('latin1').decode(data.subarray(0, 1024));
    if (head.indexOf('%PDF-') === -1) return { ok: false, reason: 'not a PDF (login or paywall page)' };
    return { ok: true, data: data };
  } catch (e) {
    return { ok: false, reason: dl.stopped ? 'stopped' : (ctrl.signal.reason === 'timeout' ? 'timed out' : 'blocked or unreachable') };
  } finally {
    clearTimeout(timer);
    dl.controllers.delete(ctrl);
  }
}

function showDownloadUi() {
  const running = dl.active;
  $('dlPdfs').hidden = running;
  $('dlPause').hidden = !running || dl.stage !== 'fetch';
  $('dlStop').hidden = !running || dl.stage !== 'fetch';
  $('dlPause').textContent = dl.paused ? 'Resume' : 'Pause';
  $('dlProgress').hidden = !running;
  const pct = dl.total ? Math.round(dl.done / dl.total * 100) : 0;
  $('dlFill').style.width = pct + '%';
  $('dlProgress').setAttribute('aria-valuenow', String(pct));
  if (running) {
    $('dlStatus').textContent = dl.stage === 'zip' ? 'Packing the ZIP file...' :
      (dl.paused ? 'Paused. ' : '') + dl.done + ' of ' + dl.total + ' (' + pct + '%), ' + mb(dl.bytes) +
      (dl.failed ? ', ' + dl.failed + ' failed' : '');
  }
}

function saveZip(zip, part, last) {
  const name = ZIP_PREFIX + '-' + stamp() + ((part > 1 || !last) ? '-part' + part : '') + '.zip';
  download(zip.finish(), name);
  return name;
}

async function runDownloads(papers) {
  Object.assign(dl, { active: true, paused: false, stopped: false, stage: 'fetch', total: papers.length, done: 0, saved: 0, failed: 0, bytes: 0 });
  showDownloadUi();
  let zip = ZipWriter.create();
  let part = 1, filesSaved = 0, next = 0;
  const failures = [];

  async function worker() {
    while (!dl.stopped) {
      while (dl.paused && !dl.stopped) await sleep(250);
      if (dl.stopped || next >= papers.length) return;
      const i = next++;
      const p = papers[i];
      const r = await fetchPdf(p.pdf_link);
      if (r.ok) {
        zip.add(pdfFileName(p, i), r.data);
        dl.saved++; dl.bytes += r.data.length;
        // A very long list goes into several ZIP files so memory use stays low.
        if (zip.size >= PART_LIMIT || zip.count >= MAX_PER_ZIP) {
          saveZip(zip, part++, false); zip = ZipWriter.create(); await sleep(500);
        }
      } else if (r.reason !== 'stopped') {
        dl.failed++;
        failures.push(String(i + 1).padStart(3, '0') + ' ' + (p.title || '(no title)') + '\r\n    ' + p.pdf_link + '\r\n    ' + r.reason);
      }
      if (r.reason !== 'stopped') dl.done++;
      showDownloadUi();
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, papers.length) }, worker));

  dl.stage = 'zip';
  showDownloadUi();
  if (failures.length) {
    zip.add('_failed-downloads.txt', new TextEncoder().encode(
      'These PDFs could not be downloaded automatically (often a login or paywall). Open the links in your browser.\r\n\r\n' + failures.join('\r\n\r\n') + '\r\n'));
  }
  let savedName = '';
  if (dl.saved > 0 || failures.length) savedName = saveZip(zip, part, true);
  const notDone = dl.total - dl.done;
  dl.active = false;
  dl.stage = '';
  showDownloadUi();
  $('dlStatus').textContent = (dl.stopped ? 'Stopped. ' : 'Finished. ') + dl.saved + ' PDF' + (dl.saved === 1 ? '' : 's') + ' zipped (' + mb(dl.bytes) + ')' +
    (dl.failed ? ', ' + dl.failed + ' failed (listed in _failed-downloads.txt)' : '') +
    (dl.stopped && notDone ? ', ' + notDone + ' not fetched' : '') +
    (savedName ? '. Saved to your Downloads folder.' : '.');
  render();
}

$('dlPdfs').addEventListener('click', async function () {
  if (dl.active) return;
  let papers = getFilteredRows().filter(function (p) { return isPaper(p) && safeUrl(p.pdf_link); });
  if (!papers.length) return;
  const capped = papers.length > MAX_PDFS_PER_RUN;
  if (capped) papers = papers.slice(0, MAX_PDFS_PER_RUN);
  if (!confirm('Save ' + papers.length + ' PDF' + (papers.length === 1 ? '' : 's') + (capped ? ' (the limit per download; narrow your filters or run again for the rest)' : '') +
      ' as one ZIP file?\n\nOnly freely available files are saved (no login, no paywall bypass). Copyright stays with the authors and publishers, so use the files for your own study and follow their terms.')) return;
  // Must be asked straight from the click. Chrome shows its own permission prompt the first time.
  let granted = false;
  try { granted = await chrome.permissions.request({ origins: originsFor(papers) }); } catch (e) { granted = false; }
  if (!granted) {
    $('dlStatus').textContent = 'Permission is needed to fetch PDFs from publisher sites. Nothing was downloaded.';
    return;
  }
  runDownloads(papers);
});
$('dlPause').addEventListener('click', function () { dl.paused = !dl.paused; showDownloadUi(); });
$('dlStop').addEventListener('click', function () {
  dl.stopped = true;
  dl.paused = false;
  dl.controllers.forEach(function (c) { c.abort('stopped'); });   // the PDFs already fetched are still zipped
});

// ---------- export ----------

// Final (deduplicated) list if the run is over, otherwise dedupe what we have so far.
function getFilteredRows() { return applyFilters(getExportRows()); }

function getExportRows() {
  if (!currentRun) return [];
  return currentRun.final || dedupeResults(currentRun.results || []);
}

// Text that starts with = + - @ can run as a formula when opened in Excel.
// Scraped text is not trusted, so we put an apostrophe in front of such cells.
function safeCell(v) {
  return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v;
}

// Flatten one result into a row with the given CSV/XLSX columns.
function toRow(item, columns) {
  const row = {};
  columns.forEach(function (col) {
    let v = item[col];
    if (col === 'matched_queries') v = (item.matched_queries || []).join('; ');
    row[col] = (v === undefined || v === null) ? '' : safeCell(v);
  });
  return row;
}

function download(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
}

function stamp() {
  return new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
}

// The filtered results, split by kind. Each group has its own columns and file name.
function exportGroups() {
  const rows = getFilteredRows();
  return [
    { name: 'papers', sheet: 'Papers', columns: CONFIG.PAPER_COLUMNS, rows: rows.filter(isPaper) },
    { name: 'datasets', sheet: 'Datasets', columns: CONFIG.DATASET_COLUMNS, rows: rows.filter(isDataset) }
  ].filter(function (g) { return g.rows.length > 0; });
}

$('exportJson').addEventListener('click', function () {
  const groups = exportGroups();
  let payload;
  if (groups.length === 2) payload = { papers: groups[0].rows, datasets: groups[1].rows };   // both kinds
  else payload = groups.length ? groups[0].rows : [];
  const name = groups.length === 1 ? 'research-' + groups[0].name : 'research-results';
  download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), name + '-' + stamp() + '.json');
});

$('exportCsv').addEventListener('click', function () {
  // One file per kind: papers and datasets have different columns.
  exportGroups().forEach(function (g, i) {
    const lines = [g.columns.join(',')];
    g.rows.map(function (r) { return toRow(r, g.columns); }).forEach(function (row) {
      lines.push(g.columns.map(function (c) { return csvEscape(row[c]); }).join(','));
    });
    // The BOM at the start tells Excel the file is UTF-8, so non-English text shows correctly.
    const blob = new Blob([String.fromCharCode(0xFEFF) + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    setTimeout(function () { download(blob, 'research-' + g.name + '-' + stamp() + '.csv'); }, i * 400);
  });
});

$('exportXlsx').addEventListener('click', function () {
  const book = XLSX.utils.book_new();
  exportGroups().forEach(function (g) {
    const sheet = XLSX.utils.json_to_sheet(g.rows.map(function (r) { return toRow(r, g.columns); }), { header: g.columns });
    XLSX.utils.book_append_sheet(book, sheet, g.sheet);
  });
  if (book.SheetNames.length === 0) return;
  const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
           'research-results-' + stamp() + '.xlsx');
});

// ---------- start up ----------
(async function init() {
  loadDefaults();
  await loadDraft();
  renderCount();
  await refresh();
  if (isActive()) showTab('progress');   // reopening the panel during a run: go straight to the queue
})();
