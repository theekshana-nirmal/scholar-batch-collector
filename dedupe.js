// dedupe.js
// Removes duplicate papers and adds simple flags.
// Needs: normalizeTitle (utils.js) and CONFIG (config.js).

// rows: raw results, each like { title, link, pdf_link, ..., query, rank }
// Returns a new array without duplicates.
function dedupeResults(rows) {
  const byKey = new Map();   // normalized title -> kept paper

  rows.forEach(function (row) {
    // If a result has no usable title, fall back to its link so it is not lost.
    const key = normalizeTitle(row.title) || row.link;
    if (!key) return;

    const existing = byKey.get(key);
    if (existing) {
      // Duplicate: keep the first one, just remember the extra query.
      if (existing.matched_queries.indexOf(row.query) === -1) {
        existing.matched_queries.push(row.query);
      }
    } else {
      const paper = Object.assign({}, row);
      paper.matched_queries = [row.query];
      delete paper.query;
      paper.is_survey = CONFIG.SURVEY_REGEX.test(row.title || '');
      paper.has_pdf = !!row.pdf_link;
      byKey.set(key, paper);
    }
  });

  return Array.from(byKey.values());
}
