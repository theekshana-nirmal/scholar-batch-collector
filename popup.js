// popup.js
// The popup only collects input, shows status and builds export files.
// The actual run happens in background.js, which keeps going when the popup is closed.

const $ = function (id) { return document.getElementById(id); };
let currentRun = null;   // latest copy of the run state from chrome.storage.local

// ---------- 1. queries ----------

// Read the textarea (one query per line) into a clean list.
function getQueries() {
  return cleanQueryList($('queries').value.split(/\r?\n/));
}

// Show the list of queries that will be searched.
function renderPreview() {
  const queries = getQueries();
  $('count').textContent = queries.length + ' queries';
  $('preview').textContent = '';
  queries.forEach(function (q) {
    const li = document.createElement('li');
    li.textContent = q;          // textContent (not innerHTML) so queries can't inject HTML
    $('preview').appendChild(li);
  });
  updateButtons();
}

$('queries').addEventListener('input', renderPreview);

// Uploading a file puts its queries into the textarea so you can still edit them.
$('file').addEventListener('change', async function () {
  const file = $('file').files[0];
  if (!file) return;
  const text = await file.text();          // File.text() reads as UTF-8
  $('queries').value = parseQueryFile(text, file.name).join('\n');
  renderPreview();
});

// ---------- 2. options ----------

function loadDefaults() {
  $('perQuery').value = CONFIG.DEFAULTS.perQuery;
  $('yearFrom').value = CONFIG.DEFAULTS.yearFrom;
  $('waitMin').value = CONFIG.DEFAULTS.waitMin;
  $('waitMax').value = CONFIG.DEFAULTS.waitMax;
}

// ---------- 3. run controls ----------

function send(type, extra) {
  return chrome.runtime.sendMessage(Object.assign({ type: type }, extra || {}));
}

$('start').addEventListener('click', async function () {
  const queries = getQueries();
  const options = {
    perQuery: Number($('perQuery').value),
    yearFrom: Number($('yearFrom').value) || '',
    waitMin: Number($('waitMin').value),
    waitMax: Number($('waitMax').value)
  };
  if (queries.length === 0) { alert('Add at least one query.'); return; }
  if (!(options.waitMin >= 5) || options.waitMax < options.waitMin) {
    alert('Wait time: min must be at least 5 and max must not be smaller than min.');
    return;
  }
  if (currentRun && currentRun.results && currentRun.results.length > 0 &&
      !confirm('Starting a new run replaces the previous results. Export them first if you need them. Continue?')) {
    return;
  }
  await send('START', { queries: queries, options: options });
});
$('pause').addEventListener('click', function () { send('PAUSE'); });
$('resume').addEventListener('click', function () { send('RESUME'); });
$('skip').addEventListener('click', function () { send('SKIP'); });
$('stop').addEventListener('click', function () { send('STOP'); });

function updateButtons() {
  const s = currentRun ? currentRun.status : 'idle';
  const active = s === 'running' || s === 'paused';
  $('start').disabled = active || getQueries().length === 0;
  $('pause').disabled = s !== 'running';
  $('resume').disabled = s !== 'paused';
  $('skip').disabled = !(s === 'paused' && currentRun.problem);
  $('stop').disabled = !active;

  const data = getExportRows();
  const hasData = data.length > 0;
  $('exportJson').disabled = !hasData;
  $('exportCsv').disabled = !hasData;
  $('exportXlsx').disabled = !hasData;
  $('exportInfo').textContent = hasData
    ? data.length + ' unique results' + (currentRun && currentRun.final ? '' : ' so far (run not finished)')
    : 'Nothing to export yet.';
}

function renderStatus() {
  const run = currentRun;
  if (!run) { $('status').textContent = 'Idle'; $('problem').textContent = ''; $('failed').textContent = ''; return; }

  const done = Math.min(run.next, run.jobs.length);
  let text = run.status.toUpperCase() + ' – page ' + done + ' of ' + run.jobs.length +
             ', ' + run.results.length + ' results collected';
  if (run.status === 'running' && run.phase === 'waiting' && run.nextAt) {
    text += ' (next page in ~' + Math.max(0, Math.round((run.nextAt - Date.now()) / 1000)) + ' s)';
  }
  $('status').textContent = text;
  $('problem').textContent = run.problem ? run.problem + '. Solve it in the Scholar tab, then press Resume.' : '';

  $('failed').textContent = '';
  run.failed.forEach(function (f) {
    const li = document.createElement('li');
    li.textContent = '"' + f.query + '" (page ' + f.page + '): ' + f.reason;
    $('failed').appendChild(li);
  });
  updateButtons();
}

async function refresh() {
  const data = await chrome.storage.local.get('run');
  currentRun = data.run || null;
  renderStatus();
}

// Update whenever the background worker saves progress.
chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes.run) {
    currentRun = changes.run.newValue || null;
    renderStatus();
  }
});
setInterval(renderStatus, 1000);   // keeps the countdown moving

// ---------- 4. export ----------

// Use the final (deduplicated) list if the run is over, otherwise dedupe what we have so far.
function getExportRows() {
  if (!currentRun) return [];
  return currentRun.final || dedupeResults(currentRun.results || []);
}

// Flatten one paper into a simple row with the CSV/XLSX columns.
function toRow(paper) {
  const row = {};
  CONFIG.COLUMNS.forEach(function (col) {
    let v = paper[col];
    if (col === 'matched_queries') v = (paper.matched_queries || []).join('; ');
    row[col] = (v === undefined || v === null) ? '' : v;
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

$('exportJson').addEventListener('click', function () {
  const blob = new Blob([JSON.stringify(getExportRows(), null, 2)], { type: 'application/json' });
  download(blob, 'scholar-results-' + stamp() + '.json');
});

$('exportCsv').addEventListener('click', function () {
  const lines = [CONFIG.COLUMNS.join(',')];
  getExportRows().map(toRow).forEach(function (row) {
    lines.push(CONFIG.COLUMNS.map(function (c) { return csvEscape(row[c]); }).join(','));
  });
  // The BOM (byte order mark) at the start tells Excel the file is UTF-8, so Sinhala shows correctly.
  const BOM = String.fromCharCode(0xFEFF);
  const blob = new Blob([BOM + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  download(blob, 'scholar-results-' + stamp() + '.csv');
});

$('exportXlsx').addEventListener('click', function () {
  const sheet = XLSX.utils.json_to_sheet(getExportRows().map(toRow), { header: CONFIG.COLUMNS });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Results');
  const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
           'scholar-results-' + stamp() + '.xlsx');
});

// ---------- start up ----------
loadDefaults();
renderPreview();
refresh();
