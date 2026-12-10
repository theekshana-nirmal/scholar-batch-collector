// content.js
// Runs on Google Scholar result pages. It only READS the page.
// It never clicks anything and never touches a CAPTCHA.
// The background worker asks for the data with the message {type: 'EXTRACT'}.

// Does the page look like a CAPTCHA / "unusual traffic" check?
function looksLikeCaptcha(checkText) {
  if (location.href.indexOf(CONFIG.CAPTCHA.urlPart) !== -1) return true;
  for (const sel of CONFIG.CAPTCHA.selectors) {
    if (document.querySelector(sel)) return true;
  }
  if (!checkText) return false;
  const text = (document.body ? document.body.innerText : '').toLowerCase();
  return CONFIG.CAPTCHA.textPhrases.some(function (p) { return text.indexOf(p) !== -1; });
}

// Read one result block and return a plain object.
function readResult(block) {
  const S = CONFIG.SELECTORS;
  const titleLink = block.querySelector(S.title);
  const titleEl = titleLink || block.querySelector(S.titleFallback);
  const pdfEl = block.querySelector(S.pdfLink);
  const metaEl = block.querySelector(S.meta);
  const snippetEl = block.querySelector(S.snippet);
  const citedEl = block.querySelector(S.citedBy);

  const meta = parseMetaLine(metaEl ? metaEl.textContent : '');

  // "Cited by 123" -> 123
  let citedBy = 0;
  if (citedEl) {
    const m = cleanText(citedEl.textContent).match(/\d+/);
    if (m) citedBy = parseInt(m[0], 10);
  }

  return {
    title: cleanText(titleEl ? titleEl.textContent : '').replace(/^\[[A-Z]+\]\s*/, ''), // drop "[PDF]" / "[BOOK]" tags
    link: titleLink ? titleLink.href : '',
    pdf_link: pdfEl ? pdfEl.href : '',
    authors: meta.authors,
    venue: meta.venue,
    year: meta.year,
    snippet: cleanText(snippetEl ? snippetEl.textContent : ''),
    cited_by: citedBy
  };
}

// Look at the page and report what we found.
// kind is 'captcha', 'empty' or 'ok'.
function extractPage() {
  // Quick checks first (URL and CAPTCHA elements).
  if (looksLikeCaptcha(false)) return { kind: 'captcha' };

  const blocks = document.querySelectorAll(CONFIG.SELECTORS.result);
  if (blocks.length === 0) {
    // No results: is it a CAPTCHA message (text check) or just an empty page?
    return { kind: looksLikeCaptcha(true) ? 'captcha' : 'empty' };
  }

  const items = Array.from(blocks).map(readResult);
  return { kind: 'ok', items: items };
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === 'EXTRACT') {
    sendResponse(extractPage());
  }
  // no async work, so we don't return true
});
