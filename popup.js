// popup.js
// The popup collects input, shows progress and builds export files.
// The real work happens in background.js, which keeps going when the popup is closed.

const $ = function (id) { return document.getElementById(id); };
let currentRun = null;   // latest copy of the run state from chrome.storage.local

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
  updateControls();
}
$('queries').addEventListener('input', renderCount);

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
    $('fileInfo').textContent = 'Imported ' + queries.length + ' queries from ' + file.name + '. You can still edit them below.';
    renderCount();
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

// The template people fill in. Column "query" is the one that matters.
const TEMPLATE_ROWS = [
  ['topic', 'query'],
  ['Example: small GPU', '"LoRA" OR "QLoRA" "single GPU" fine-tuning -survey'],
  ['Example: exact phrase', 'intitle:"retrieval-augmented generation" chatbot evaluation'],
  ['Example: Sinhala', '"Sinhala" OR "Sri Lanka" "fine-tuned" dataset -survey']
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
    ['3. Save the file, open Scholar Batch Collector and drop the file onto the import box.'],
    ['Search tips: a space means AND. Write OR in capitals. Use "quotes" for an exact phrase, -word to exclude a word, intitle: for titles only.']
  ]);
  help['!cols'] = [{ wch: 110 }];
  XLSX.utils.book_append_sheet(book, help, 'How to use');
  const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
           'scholar-queries-template.xlsx');
});

$('tplCsv').addEventListener('click', function () {
  const text = TEMPLATE_ROWS.map(function (r) { return r.map(csvEscape).join(','); }).join('\r\n');
  download(new Blob([String.fromCharCode(0xFEFF) + text], { type: 'text/csv;charset=utf-8' }),
           'scholar-queries-template.csv');
});

// ---------- options ----------

function loadDefaults() {
  $('per' + CONFIG.DEFAULTS.perQuery).checked = true;
  $('yearFrom').value = CONFIG.DEFAULTS.yearFrom;
  $('waitMin').value = CONFIG.DEFAULTS.waitMin;
  $('waitMax').value = CONFIG.DEFAULTS.waitMax;
}

function getOptions() {
  return {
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
      !confirm('Starting again replaces the previous results. Export them first if you need them. Continue?')) {
    return;
  }
  await send('START', { queries: queries, options: options });
}

$('primary').addEventListener('click', function () {
  const s = currentRun ? currentRun.status : 'idle';
  if (s === 'running') send('PAUSE');
  else if (s === 'paused') send('RESUME');
  else startRun();
});
$('skip').addEventListener('click', function () { send('SKIP'); });
$('stop').addEventListener('click', function () { send('STOP'); });

// ---------- drawing the screen ----------

function secondsLeft(run) {
  return run.nextAt ? Math.max(0, Math.round((run.nextAt - Date.now()) / 1000)) : 0;
}

// What to show for one query in the queue list: { s: state, label: text }
function queryState(run, qi) {
  const mine = [];
  run.jobs.forEach(function (j, i) { if (j.qi === qi) mine.push(i); });
  const first = mine[0], last = mine[mine.length - 1];
  const query = run.queries[qi];
  const n = run.results.filter(function (r) { return r.query === query; }).length;
  const finished = run.status === 'done' || run.status === 'stopped';

  if (run.next > last) {
    return n > 0 ? { s: 'done', label: n + ' results' } : { s: 'skipped', label: 'Skipped' };
  }
  if (run.next >= first && !finished) {
    if (run.status === 'paused') {
      return run.problem ? { s: 'problem', label: 'Needs you' } : { s: 'active', label: 'Paused' };
    }
    if (run.phase === 'loading') return { s: 'active', label: 'Loading page ' + (run.jobs[run.next].page + 1) };
    return { s: 'active', label: 'Next page in ' + secondsLeft(run) + ' s' };
  }
  if (n > 0) return { s: 'done', label: n + ' results' };
  return { s: 'waiting', label: finished ? 'Not run' : 'Waiting' };
}

function render() {
  const run = currentRun;
  const active = isActive();

  // pill
  let pill = ['idle', 'Ready'];
  if (run) {
    if (run.status === 'running') pill = ['running', 'Running'];
    else if (run.status === 'paused') pill = run.problem ? ['problem', 'Needs you'] : ['paused', 'Paused'];
    else if (run.status === 'done') pill = ['done', 'Finished'];
    else if (run.status === 'stopped') pill = ['paused', 'Stopped'];
  }
  $('pill').dataset.state = pill[0];
  $('pill').textContent = pill[1];

  // hide the editor while a run is active so the queue has room
  $('editor').hidden = active;
  document.querySelector('.options').hidden = active;
  $('progress').hidden = !run;

  if (run) {
    const total = run.jobs.length;
    const done = Math.min(run.next, total);
    const pct = run.status === 'done' ? 100 : Math.round(done / total * 100);
    $('barFill').style.width = pct + '%';
    $('bar').setAttribute('aria-valuenow', String(pct));
    $('statusText').textContent = 'Page ' + done + ' of ' + total + ', ' + run.results.length + ' results';

    $('problem').hidden = !run.problem;
    $('problem').textContent = run.problem
      ? run.problem + '. Solve it in the Scholar tab, then press Resume.' : '';

    $('queue').textContent = '';
    run.queries.forEach(function (q, qi) {
      const st = queryState(run, qi);
      const li = document.createElement('li');
      li.dataset.s = st.s;
      const name = document.createElement('span');
      name.className = 'q';
      name.textContent = q;            // textContent so queries can't inject HTML
      name.title = q;
      const label = document.createElement('span');
      label.className = 's';
      label.textContent = st.label;
      li.appendChild(name);
      li.appendChild(label);
      $('queue').appendChild(li);
    });
  }
  updateControls();
}

function updateControls() {
  const s = currentRun ? currentRun.status : 'idle';
  const active = isActive();

  $('primary').textContent = s === 'running' ? 'Pause' : (s === 'paused' ? 'Resume' : 'Start collecting');
  $('primary').disabled = !active && getQueries().length === 0;
  $('skip').hidden = !(s === 'paused' && currentRun.problem);
  $('stop').hidden = !active;

  const rows = getExportRows();
  const has = rows.length > 0;
  ['exportJson', 'exportCsv', 'exportXlsx'].forEach(function (id) { $(id).disabled = !has; });
  $('exportInfo').textContent = has
    ? rows.length + ' unique results' + (currentRun && currentRun.final ? '' : ' so far')
    : 'Nothing to export yet';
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

// ---------- export ----------

// Final (deduplicated) list if the run is over, otherwise dedupe what we have so far.
function getExportRows() {
  if (!currentRun) return [];
  return currentRun.final || dedupeResults(currentRun.results || []);
}

// Flatten one paper into a row with the CSV/XLSX columns.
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
  download(new Blob([JSON.stringify(getExportRows(), null, 2)], { type: 'application/json' }),
           'scholar-results-' + stamp() + '.json');
});

$('exportCsv').addEventListener('click', function () {
  const lines = [CONFIG.COLUMNS.join(',')];
  getExportRows().map(toRow).forEach(function (row) {
    lines.push(CONFIG.COLUMNS.map(function (c) { return csvEscape(row[c]); }).join(','));
  });
  // The BOM at the start tells Excel the file is UTF-8, so Sinhala shows correctly.
  download(new Blob([String.fromCharCode(0xFEFF) + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
           'scholar-results-' + stamp() + '.csv');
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
renderCount();
refresh();
