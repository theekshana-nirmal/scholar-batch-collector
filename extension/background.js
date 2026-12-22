// background.js  (MV3 service worker)
//
// IMPORTANT: Chrome stops this worker after ~30 seconds of inactivity, so we
//  - never wait with setTimeout for the 20-40 s pauses: we use chrome.alarms instead
//  - keep ALL progress in chrome.storage.local (key "run"), never only in variables
//
// Life of a run:
//   START -> runJob() loads a Scholar URL in our tab
//         -> tab finishes loading -> onTabComplete() asks content.js for the results
//         -> results saved, an alarm is set for the next job
//         -> alarm fires -> runJob() ... until all jobs are done -> finishRun()
// Any CAPTCHA / empty page -> pauseForProblem(): we stop and wait for the user.

importScripts('config.js', 'utils.js', 'dataset-parse.js', 'dedupe.js');

const SCHOLAR_HOST = 'scholar.google.com';
const DATASET_HOST = CONFIG.DATASET.host;

const ALARM_NEXT = 'next-job';        // fires when it is time to load the next page
const ALARM_TIMEOUT = 'page-timeout'; // safety net if a page never finishes loading

// Clicking the toolbar icon opens the side panel (chrome.sidePanel, Chrome 114+ and Edge).
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(function (e) { console.error(e); });

// ---------- tiny helpers ----------

async function getRun() {
  const data = await chrome.storage.local.get('run');
  return data.run || null;
}

async function saveRun(run) {
  await chrome.storage.local.set({ run: run });
}

// Events can arrive at the same moment. This makes our handlers run one after another.
let queue = Promise.resolve();
function serialize(fn) {
  const p = queue.then(function () { return fn(); });
  queue = p.catch(function () {});
  return p;
}

// One job = one page load: a Scholar results page or a Dataset Search results page.
function buildUrl(job, query, yearFrom) {
  if (job.source === 'dataset') {
    const d = new URL('https://' + DATASET_HOST + '/search');
    d.searchParams.set('query', query);
    return d.toString();
  }
  const page = job.page;
  const url = new URL('https://' + SCHOLAR_HOST + '/scholar');
  url.searchParams.set('q', query);
  if (yearFrom) url.searchParams.set('as_ylo', String(yearFrom));
  if (page > 0) url.searchParams.set('start', String(page * 10)); // page 1 -> start=10
  return url.toString();
}

function randomWaitMs(options) {
  const min = Number(options.waitMin);
  const max = Math.max(min, Number(options.waitMax));
  return (min + Math.random() * (max - min)) * 1000;
}

// Badge colours, the same values as in tokens.css (a worker cannot read CSS). Navy text reads well on both.
const BADGE_PROBLEM = '#FF6B6B';   // --coral
const BADGE_DONE = '#AB9CFF';      // --action
const BADGE_TEXT = '#1E293B';      // --on-action

async function setBadge(text, color) {
  await chrome.action.setBadgeText({ text: text });
  if (color) await chrome.action.setBadgeBackgroundColor({ color: color });
  if (color && chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: BADGE_TEXT });
}

function notify(message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'Libroo Research Collector',
    message: message
  });
}

async function clearAlarms() {
  await chrome.alarms.clear(ALARM_NEXT);
  await chrome.alarms.clear(ALARM_TIMEOUT);
}

// ---------- starting, running, finishing ----------

async function startRun(queries, options) {
  // Per query, in order: the Scholar page(s), then the Dataset Search page.
  // 20 Scholar results = two pages. Dataset Search always gives all results in one page.
  const jobs = [];
  queries.forEach(function (q, qi) {
    if (options.mode !== 'datasets') {
      jobs.push({ qi: qi, page: 0, source: 'scholar' });
      if (Number(options.perQuery) === 20) jobs.push({ qi: qi, page: 1, source: 'scholar' });
    }
    if (options.mode !== 'papers') jobs.push({ qi: qi, page: 0, source: 'dataset' });
  });

  const run = {
    status: 'running',    // running | paused | done | stopped
    phase: 'waiting',     // waiting | loading
    options: options,
    queries: queries,
    jobs: jobs,
    next: 0,              // index of the next job to do
    tabId: null,
    results: [],          // raw results (saved after every page)
    final: null,          // deduplicated results, filled when finished
    failed: [],           // [{query, page, reason, time}]
    problem: null,        // text shown when paused because of a problem
    nextAt: null,         // when the next page will load (ms timestamp)
    startedAt: Date.now()
  };
  await clearAlarms();
  await setBadge('', null);
  await runJob(run);
}

// Load the page for jobs[run.next] in our tab.
async function runJob(run) {
  if (run.next >= run.jobs.length) {
    await finishRun(run, 'done');
    return;
  }
  const job = run.jobs[run.next];
  const url = buildUrl(job, run.queries[job.qi], run.options.yearFrom);

  run.status = 'running';
  run.phase = 'loading';
  run.problem = null;
  run.nextAt = null;
  await saveRun(run);

  // If a page never finishes loading, the timeout alarm pauses the run.
  chrome.alarms.create(ALARM_TIMEOUT, { delayInMinutes: 1 });

  // Reuse our tab if it still exists, otherwise open a new one.
  let reused = false;
  if (run.tabId !== null) {
    try {
      await chrome.tabs.update(run.tabId, { url: url });
      reused = true;
    } catch (e) { /* tab was closed */ }
  }
  if (!reused) {
    const tab = await chrome.tabs.create({ url: url, active: true });
    run.tabId = tab.id;
    await saveRun(run);
  }
}

// Called when any tab finishes loading. We only care about our own tab.
async function onTabComplete(tabId) {
  const run = await getRun();
  if (!run || run.status !== 'running' || run.phase !== 'loading' || run.tabId !== tabId) return;

  const job = run.jobs[run.next];
  const query = run.queries[job.qi];
  const tab = await chrome.tabs.get(tabId);
  const url = tab.url || '';

  // Without the "tabs" permission Chrome hides the address of any page outside our two sites. So an empty
  // address here means Google sent us elsewhere (its check page) or the page did not load: stop and ask.
  if (!url) {
    await pauseForProblem(run, 'CAPTCHA / unusual traffic check (Google asked for a check, or the page did not load)');
    return;
  }

  // Google's check page lives outside our two sites (no content script there).
  if (url.indexOf(CONFIG.CAPTCHA.urlPart) !== -1) {
    await pauseForProblem(run, 'CAPTCHA / unusual traffic check');
    return;
  }
  // Ignore a stale "complete" event from a previous page (the other site, or an old query).
  const isDataset = job.source === 'dataset';
  try {
    const u = new URL(url);
    const known = u.hostname === SCHOLAR_HOST || u.hostname === DATASET_HOST;
    const expectedHost = isDataset ? DATASET_HOST : SCHOLAR_HOST;
    if (known && u.hostname !== expectedHost) return;
    const shown = u.searchParams.get(isDataset ? 'query' : 'q');
    if (known && (shown || '').toLowerCase() !== query.toLowerCase()) return;
  } catch (e) { return; }

  // Ask the content script for the results (retry a few times in case it is not ready yet).
  let reply = null;
  for (let attempt = 0; attempt < 4 && !reply; attempt++) {
    try {
      reply = await chrome.tabs.sendMessage(tabId, { type: isDataset ? 'EXTRACT_DATASETS' : 'EXTRACT' });
    } catch (e) {
      await new Promise(function (r) { setTimeout(r, 1000); }); // short wait, worker stays awake
    }
  }

  if (!reply) {
    await pauseForProblem(run, 'Could not read the page');
  } else if (reply.kind === 'captcha') {
    await pauseForProblem(run, 'CAPTCHA / unusual traffic check');
  } else if (reply.kind === 'empty') {
    await pauseForProblem(run, 'No results found on the page');
  } else {
    // Success: add source, query and rank to each result and save.
    // Rank is the position on the page. Datasets from other kinds of sites are ignored,
    // then the first N of the rest are kept.
    let items = reply.items.map(function (item, i) { item.rank = job.page * 10 + i + 1; return item; });
    if (isDataset && run.options.onlyResearchSites) {
      const before = items.length;
      items = items.filter(function (d) { return datasetAllowed(d, run.options.sites); });
      run.ignored = (run.ignored || 0) + (before - items.length);
    }
    const limit = isDataset ? Math.min(Number(run.options.perQuery) || 10, CONFIG.DATASET.maxPerQuery) : items.length;
    items.slice(0, limit).forEach(function (item) {
      item.source = job.source;
      item.query = query;
      run.results.push(item);
    });
    run.skipStreak = 0;
    run.next++;
    await chrome.alarms.clear(ALARM_TIMEOUT);
    await scheduleNext(run);
  }
}

// Wait a random time, then let the alarm trigger the next job.
async function scheduleNext(run) {
  if (run.next >= run.jobs.length) {
    await finishRun(run, 'done');
    return;
  }
  const wait = randomWaitMs(run.options);
  run.phase = 'waiting';
  run.nextAt = Date.now() + wait;
  await saveRun(run);
  chrome.alarms.create(ALARM_NEXT, { when: run.nextAt });
}

// Stop and tell the user. We do NOT advance run.next, so Resume retries the same page.
async function pauseForProblem(run, reason) {
  const job = run.jobs[run.next];

  // "Skip it and carry on": log the problem, give up on this page and move on.
  // A CAPTCHA always pauses (pushing on would only make Google stricter), and so do
  // 3 failed pages in a row (something is wrong, a person should look).
  const isCaptcha = reason.indexOf('CAPTCHA') === 0;
  if (run.options.onError === 'skip' && !isCaptcha && (run.skipStreak || 0) < 3) {
    run.skipStreak = (run.skipStreak || 0) + 1;
    run.failed.push({
      query: run.queries[job.qi], page: job.page + 1, source: job.source,
      reason: reason + ' (skipped)', time: new Date().toISOString()
    });
    run.next++;
    run.problem = null;
    await chrome.alarms.clear(ALARM_TIMEOUT);
    await scheduleNext(run);
    return;
  }

  run.status = 'paused';
  run.phase = 'waiting';
  run.problem = reason;
  run.failed.push({
    query: run.queries[job.qi],
    page: job.page + 1,
    source: job.source,
    reason: reason,
    time: new Date().toISOString()
  });
  await clearAlarms();
  await saveRun(run);
  await setBadge('!', BADGE_PROBLEM);
  notify(isCaptcha
    ? 'Google may be asking for a check. Look at the search tab, complete it if there is one, then press Resume in the side panel.'
    : reason + '. Look at the search tab, then press Resume or Skip page in the side panel.');
  try { await chrome.tabs.update(run.tabId, { active: true }); } catch (e) {}
}

async function finishRun(run, status) {
  run.status = status;                       // 'done' or 'stopped'
  run.phase = 'waiting';
  run.nextAt = null;
  run.final = dedupeResults(run.results);    // remove duplicates, add flags
  await clearAlarms();
  await saveRun(run);
  await setBadge(status === 'done' ? 'OK' : '', BADGE_DONE);
  if (status === 'done') {
    notify('Finished: ' + run.final.length + ' unique result' + (run.final.length === 1 ? '' : 's') + '. Open the side panel to filter and export.');
  }
}

// ---------- messages from the side panel ----------

// Never trust input blindly, even from our own panel: clamp sizes and numbers.
function sanitizeStart(msg) {
  if (!Array.isArray(msg.queries) || !msg.options) return null;
  const queries = cleanQueryList(msg.queries.filter(function (q) { return typeof q === 'string'; }))
    .slice(0, 500)
    .map(function (q) { return q.slice(0, 300); });
  if (queries.length === 0) return null;
  const clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, Number(v) || lo)); };
  const year = Math.round(Number(msg.options.yearFrom));
  const waitMin = clamp(msg.options.waitMin, 5, 3600);
  return {
    queries: queries,
    options: {
      mode: CONFIG.MODES.indexOf(msg.options.mode) !== -1 ? msg.options.mode : 'papers',
      onError: msg.options.onError === 'skip' ? 'skip' : 'pause',
      onlyResearchSites: msg.options.onlyResearchSites !== false,
      sites: (Array.isArray(msg.options.sites) ? msg.options.sites : [])
        .filter(function (s) { return typeof s === 'string'; })
        .map(function (s) { return s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, ''); })
        .filter(Boolean).slice(0, 200),
      perQuery: Number(msg.options.perQuery) === 20 ? 20 : 10,
      yearFrom: year >= 1900 && year <= 2100 ? year : '',
      waitMin: waitMin,
      waitMax: Math.max(waitMin, clamp(msg.options.waitMax, 5, 3600))
    }
  };
}

async function handleMessage(msg) {
  const run = await getRun();

  if (msg.type === 'START') {
    const clean = sanitizeStart(msg);
    if (!clean) return { ok: false };
    await startRun(clean.queries, clean.options);
    return { ok: true };
  }
  if (msg.type === 'CLEAR') {
    // Forget the saved results. Not allowed while a run is active (Stop it first).
    if (run && (run.status === 'running' || run.status === 'paused')) return { ok: false };
    await chrome.storage.local.remove('run');
    await setBadge('', null);
    return { ok: true };
  }
  if (!run) return { ok: false };

  if (msg.type === 'PAUSE' && run.status === 'running') {
    run.status = 'paused';
    run.problem = null;
    await clearAlarms();
    await saveRun(run);
  } else if (msg.type === 'RESUME' && run.status === 'paused') {
    await setBadge('', null);
    if (run.phase === 'loading' || run.problem) {
      await runJob(run);            // retry the page that had the problem
    } else {
      run.status = 'running';       // was paused while waiting: carry on with a normal wait
      await scheduleNext(run);
    }
  } else if (msg.type === 'SKIP' && run.status === 'paused') {
    run.next++;                     // give up on the current page and go on
    run.problem = null;
    await setBadge('', null);
    run.status = 'running';
    await runJob(run);
  } else if (msg.type === 'STOP' && (run.status === 'running' || run.status === 'paused')) {
    await finishRun(run, 'stopped');
  }
  return { ok: true };
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || !msg.type || msg.type === 'EXTRACT') return; // EXTRACT is for content.js
  // Only accept commands from our own page (in the side panel or open in a full tab), never from a web page's content script.
  if (sender.id !== chrome.runtime.id || (sender.url || '').indexOf(chrome.runtime.getURL('')) !== 0) return;
  serialize(function () { return handleMessage(msg); })
    .then(sendResponse)
    .catch(function (e) { sendResponse({ ok: false, error: String(e) }); });
  return true; // we answer asynchronously
});

// ---------- browser events (listeners must be registered at the top level) ----------

chrome.alarms.onAlarm.addListener(function (alarm) {
  serialize(async function () {
    const run = await getRun();
    if (!run || run.status !== 'running') return;
    if (alarm.name === ALARM_NEXT && run.phase === 'waiting') {
      await runJob(run);
    } else if (alarm.name === ALARM_TIMEOUT && run.phase === 'loading') {
      await pauseForProblem(run, 'Page took too long to load');
    }
  });
});

chrome.tabs.onUpdated.addListener(function (tabId, changeInfo) {
  if (changeInfo.status === 'complete') {
    serialize(function () { return onTabComplete(tabId); });
  }
});

// If the user closes our tab during a run, pause instead of silently opening a new one.
chrome.tabs.onRemoved.addListener(function (tabId) {
  serialize(async function () {
    const run = await getRun();
    if (run && run.status === 'running' && run.tabId === tabId) {
      run.status = 'paused';
      run.problem = 'The search tab was closed';
      run.tabId = null;
      await clearAlarms();
      await saveRun(run);
      await setBadge('!', BADGE_PROBLEM);
    }
  });
});

// Alarms do not survive a browser restart, so pause any run that was in progress.
chrome.runtime.onStartup.addListener(function () {
  serialize(async function () {
    const run = await getRun();
    if (run && run.status === 'running') {
      run.status = 'paused';
      run.problem = 'Browser was restarted';
      run.tabId = null;
      await saveRun(run);
    }
  });
});
