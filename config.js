// config.js
// Everything you might need to change lives here.
// Scholar changes its HTML now and then: if extraction stops working,
// fix the selectors below (nothing else needs editing).

const CONFIG = {
  // CSS selectors used by content.js to read a results page.
  SELECTORS: {
    result: '.gs_r.gs_or.gs_scl',      // one search result block
    title: 'h3.gs_rt a',               // title link (has the href)
    titleFallback: 'h3.gs_rt',         // title text when a result has no link
    pdfLink: '.gs_or_ggsm a',          // the [PDF] link on the right side
    meta: '.gs_a',                     // "authors - venue, year - publisher"
    snippet: '.gs_rs',                 // text snippet
    citedBy: '.gs_fl a[href*="cites="]' // "Cited by 123" link
  },

  // Signs that Google is asking us to prove we are human.
  CAPTCHA: {
    selectors: ['#gs_captcha_ccl', '#captcha-form', 'form[action*="sorry"]'],
    urlPart: '/sorry/',
    textPhrases: ['unusual traffic', 'not a robot', 'recaptcha']
  },

  // Defaults shown in the popup.
  DEFAULTS: {
    perQuery: 10,   // 10 or 20 results per query
    yearFrom: 2023,
    waitMin: 20,    // seconds between page loads (random between min and max)
    waitMax: 40
  },

  // Words that mark a paper as a survey (matched against the title).
  SURVEY_REGEX: /survey|review|systematic/i,

  // Column order for CSV and XLSX.
  COLUMNS: ['title', 'authors', 'venue', 'year', 'cited_by', 'link', 'pdf_link',
            'snippet', 'matched_queries', 'rank', 'is_survey']
};
