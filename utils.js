// utils.js
// Small helper functions shared by the content script, background worker and popup.
// They are plain functions with no Chrome APIs, so they are easy to test.

// Tidy a piece of text: remove invisible characters, fix odd spaces, collapse whitespace.
function cleanText(text) {
  if (!text) return '';
  return String(text)
    .replace(/[\u{200B}-\u{200D}\u{2060}\u{FEFF}]/gu, '')                // zero-width characters
    .replace(/[\u{00A0}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/gu, ' ') // odd spaces -> normal space
    .replace(/[\u{0000}-\u{001F}\u{007F}-\u{009F}]/gu, ' ')              // control characters
    .replace(/\s+/g, ' ')                                                 // many spaces -> one
    .trim();
}

// Scholar's grey line looks like:  "A Smith, B Jones - Journal of X, 2023 - publisher.com"
// Returns { authors, venue, year }.
function parseMetaLine(line) {
  const clean = cleanText(line);
  const parts = clean.split(' - ');
  const authors = parts[0] || '';
  let venue = parts.length > 1 ? parts[1] : '';

  // The year is the last 4-digit number between 1900 and 2099 in the line.
  const years = clean.match(/\b(?:19|20)\d{2}\b/g);
  const year = years ? years[years.length - 1] : '';

  // Remove a trailing ", 2023" from the venue.
  venue = venue.replace(/,?\s*(?:19|20)\d{2}\s*$/, '').trim();
  return { authors: authors, venue: venue, year: year };
}

// Make titles comparable: lowercase, no punctuation, single spaces.
// \p{L} = letters, \p{M} = combining marks (needed for scripts such as Hindi or Sinhala), \p{N} = numbers.
function normalizeTitle(title) {
  return cleanText(title)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Read CSV text into an array of rows (each row is an array of cells).
// Handles quoted cells, "" for a quote inside a cell, and commas/newlines inside quotes.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row);
      row = []; field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

// Turn an uploaded file's text into a list of queries.
//  - .txt: one query per line
//  - .csv: use the column named "query" if there is one, otherwise the first column
function parseQueryFile(text, fileName) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); // remove BOM
  if (/\.csv$/i.test(fileName || '')) {
    return queriesFromRows(parseCsv(text));
  }
  return cleanQueryList(text.split(/\r?\n/));
}

// rows = array of arrays (from a CSV or an Excel sheet).
// Uses the column headed "query" if there is one, otherwise the first column.
function queriesFromRows(rows) {
  let col = 0;
  let start = 0;
  if (rows.length > 0) {
    const idx = rows[0].map(function (h) { return cleanText(h).toLowerCase(); }).indexOf('query');
    if (idx >= 0) { col = idx; start = 1; }
  }
  return cleanQueryList(rows.slice(start).map(function (r) { return r[col] || ''; }));
}

// Trim, drop empty lines and exact repeats.
function cleanQueryList(list) {
  const seen = new Set();
  const out = [];
  list.forEach(function (q) {
    const c = cleanText(q);
    if (c && !seen.has(c)) { seen.add(c); out.push(c); }
  });
  return out;
}

// Put a value in quotes for CSV if needed.
function csvEscape(value) {
  const s = (value === null || value === undefined) ? '' : String(value);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
