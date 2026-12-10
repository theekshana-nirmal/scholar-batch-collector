// dedupe.js
// Removes duplicate papers (same title, or same link) and duplicate datasets
// (same dataset id, same title + provider, or same URL), and adds simple flags.
// Needs: normalizeTitle (utils.js) and CONFIG (config.js).

// rows: raw results of both kinds. A row with source 'dataset' is a dataset,
// anything else is a paper. Returns papers first, then datasets, each with a "source" field.
function dedupeResults(rows) {
  const papers = dedupePapers(rows.filter(function (r) { return r.source !== 'dataset'; }));
  const datasets = dedupeDatasets(rows.filter(function (r) { return r.source === 'dataset'; }));
  return papers.concat(datasets);
}

function dedupeDatasets(rows) {
  const byKey = new Map();
  const out = [];
  rows.forEach(function (row) {
    const keys = [];
    if (row.doc_id) keys.push('id:' + row.doc_id);
    const t = normalizeTitle((row.title || '').replace(/&/g, ' and '));
    if (t) keys.push('tp:' + t + '|' + normalizeTitle(row.provider || ''));
    if (row.url) keys.push('url:' + row.url);
    if (keys.length === 0) return;

    let existing = null;
    for (let i = 0; i < keys.length && !existing; i++) existing = byKey.get(keys[i]);
    if (existing) {
      if (existing.matched_queries.indexOf(row.query) === -1) existing.matched_queries.push(row.query);
      ['title', 'provider', 'date', 'license', 'description', 'url', 'doc_id'].forEach(function (f) {
        if (!existing[f] && row[f]) existing[f] = row[f];
      });
      const have = existing.formats ? existing.formats.split('; ') : [];
      (row.formats ? row.formats.split('; ') : []).forEach(function (f) { if (have.indexOf(f) === -1) have.push(f); });
      existing.formats = have.join('; ');
      keys.forEach(function (k) { if (!byKey.has(k)) byKey.set(k, existing); });
    } else {
      const ds = Object.assign({}, row, { source: 'dataset', matched_queries: [row.query] });
      delete ds.query;
      out.push(ds);
      keys.forEach(function (k) { byKey.set(k, ds); });
    }
  });
  return out;
}

function dedupePapers(rows) {
  const byTitle = new Map();   // normalized title -> kept paper
  const byLink = new Map();    // link -> kept paper
  const papers = [];

  rows.forEach(function (row) {
    // "&" and "and" should count as the same word.
    const titleKey = normalizeTitle((row.title || '').replace(/&/g, ' and '));
    const linkKey = row.link || '';
    if (!titleKey && !linkKey) return;

    const existing = (titleKey && byTitle.get(titleKey)) || (linkKey && byLink.get(linkKey));
    if (existing) {
      // Duplicate: keep the first one, remember the extra query,
      // and fill in anything the first copy was missing (e.g. the PDF link).
      if (existing.matched_queries.indexOf(row.query) === -1) {
        existing.matched_queries.push(row.query);
      }
      ['title', 'link', 'pdf_link', 'authors', 'venue', 'year', 'snippet'].forEach(function (f) {
        if (!existing[f] && row[f]) existing[f] = row[f];
      });
      if ((Number(row.cited_by) || 0) > (Number(existing.cited_by) || 0)) existing.cited_by = row.cited_by;
      existing.has_pdf = !!existing.pdf_link;
      existing.is_survey = CONFIG.SURVEY_REGEX.test(existing.title || '');
      if (titleKey && !byTitle.has(titleKey)) byTitle.set(titleKey, existing);
      if (linkKey && !byLink.has(linkKey)) byLink.set(linkKey, existing);
    } else {
      const paper = Object.assign({}, row);
      paper.matched_queries = [row.query];
      delete paper.query;
      paper.is_survey = CONFIG.SURVEY_REGEX.test(row.title || '');
      paper.has_pdf = !!row.pdf_link;
      paper.source = 'scholar';
      papers.push(paper);
      if (titleKey) byTitle.set(titleKey, paper);
      if (linkKey) byLink.set(linkKey, paper);
    }
  });

  return papers;
}
