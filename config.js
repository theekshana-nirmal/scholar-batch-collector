// config.js
// Everything you might need to change lives here.
// Scholar and Dataset Search change their pages now and then: if extraction
// stops working, fix the selectors / payload positions below.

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

  // Google Dataset Search (datasetsearch.research.google.com).
  // The results page already contains its first 20 results as JSON inside a
  // <script> (AF_initDataCallback, key ds:0), so we read that instead of clicking
  // through the page. The numbers are positions inside one result entry.
  // If the payload ever changes, content-dataset.js falls back to the visible list.
  DATASET: {
    host: 'datasetsearch.research.google.com',
    maxPerQuery: 20,                       // the page ships 20 results
    PAYLOAD: {
      title: [36, 0, 1], altTitle: [1, 0], displayTitle: [4, 0],
      providerName: [2, 2], providerDomain: [2, 4], providerHost: [2, 1],
      providerUrl: [2, 6, 2], pageUrl: [43],
      date: [39], format: [40], files: [10], tags: [8],
      licenseUrl: [13, 0, 1, 0], description: [27, 0, 1]
    },
    SELECTORS: {                           // fallback: the visible result list
      item: 'li.UnWQ5 [data-docid]',
      title: 'h1',
      provider: 'ul li'
    },
    FORMAT_WORDS: ['csv', 'tsv', 'json', 'jsonl', 'parquet', 'zip', 'xlsx', 'xls', 'txt', 'text',
                   'xml', 'pdf', 'arrow', 'sql', 'rdf', 'hdf5', 'geojson', 'shp', 'audio', 'image'],
    LICENSE_WORDS: /^(cc0|cc-|mit$|apache|gpl|lgpl|agpl|bsd|odc|odbl|pddl|cdla|openrail|unlicense|other$|unknown$)/i,
    DESCRIPTION_MAX: 500,
    // Only datasets hosted on these sites are kept (a domain also matches its sub-domains,
    // so mendeley.com covers data.mendeley.com). Editable in the panel.
    DEFAULT_SITES: ['zenodo.org', 'figshare.com', 'osf.io', 'datadryad.org', 'dataverse.harvard.edu',
      'dataverse.org', 'mendeley.com', 'kaggle.com', 'github.com', 'data.world', 'physionet.org',
      'openneuro.org', 'ieee-dataport.org', 'icpsr.umich.edu', 'ukdataservice.ac.uk', 'gesis.org',
      'pangaea.de', 'data.gov', 'data.europa.eu', 'data.worldbank.org', 'data.un.org',
      'ourworldindata.org', 'data.nasa.gov', 'earthdata.nasa.gov', 'opendata.cern.ch',
      'ncbi.nlm.nih.gov', 'ebi.ac.uk', 'commons.datacite.org']
  },

  // Which sources a run covers.
  MODES: ['papers', 'datasets', 'both'],

  // Defaults shown in the popup.
  DEFAULTS: {
    mode: 'papers',
    onlyResearchSites: true,   // datasets: ignore results from other kinds of sites
    onError: 'pause',          // 'pause' (ask me) or 'skip' (carry on)
    perQuery: 10,   // 10 or 20 results per query
    yearFrom: 2023,
    waitMin: 20,    // seconds between page loads (random between min and max)
    waitMax: 40
  },

  // Words that mark a paper as a survey (matched against the title).
  SURVEY_REGEX: /survey|review|systematic/i,

  // Column order for CSV and XLSX.
  PAPER_COLUMNS: ['title', 'authors', 'venue', 'year', 'cited_by', 'link', 'pdf_link',
                  'snippet', 'matched_queries', 'rank', 'is_survey'],
  DATASET_COLUMNS: ['title', 'provider', 'date', 'formats', 'license', 'description',
                    'url', 'matched_queries', 'rank']
};
CONFIG.COLUMNS = CONFIG.PAPER_COLUMNS;   // old name, kept so nothing breaks
