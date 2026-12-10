// content-dataset.js
// Runs on Google Dataset Search result pages. It only READS the page.
// The results page ships its first 20 results as JSON inside a <script>, so nothing
// has to be clicked. If that JSON is missing, we fall back to the visible list.
// The background worker asks for the data with the message {type: 'EXTRACT_DATASETS'}.
// Needs: CONFIG (config.js), cleanText (utils.js), dataset-parse.js.

function datasetLooksLikeCaptcha(checkText) {
  if (location.href.indexOf(CONFIG.CAPTCHA.urlPart) !== -1) return true;
  for (const sel of CONFIG.CAPTCHA.selectors) {
    if (document.querySelector(sel)) return true;
  }
  if (!checkText) return false;
  const text = (document.body ? document.body.innerText : '').toLowerCase();
  return CONFIG.CAPTCHA.textPhrases.some(function (p) { return text.indexOf(p) !== -1; });
}

// Fallback: read what is visible in the left-hand list (title and provider only).
function datasetsFromDom() {
  const S = CONFIG.DATASET.SELECTORS;
  return Array.from(document.querySelectorAll(S.item)).map(function (el) {
    const titleEl = el.querySelector(S.title);
    const provEl = el.querySelector(S.provider);
    return {
      title: cleanText(titleEl ? titleEl.textContent : ''),
      provider: cleanText(provEl ? provEl.textContent : ''),
      date: '', formats: '', license: '', description: '',
      url: '',
      doc_id: el.getAttribute('data-docid') || ''
    };
  }).filter(function (d) { return d.title; });
}

function extractDatasets() {
  if (datasetLooksLikeCaptcha(false)) return { kind: 'captcha' };

  const scripts = Array.from(document.scripts).map(function (s) { return s.textContent || ''; });
  let items = datasetsFromPayload(findDatasetPayload(scripts));
  let source = 'payload';
  if (items.length === 0) { items = datasetsFromDom(); source = 'dom'; }

  if (items.length === 0) {
    return { kind: datasetLooksLikeCaptcha(true) ? 'captcha' : 'empty' };
  }
  return { kind: 'ok', items: items, via: source };
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === 'EXTRACT_DATASETS') {
    sendResponse(extractDatasets());
  }
});
