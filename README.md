# Scholar Batch Collector

A small Chrome extension (Manifest V3) for personal study. You give it a short list of your own
search queries. It opens **one** Google Scholar tab, loads each query slowly (random 20-40 s gap),
reads the first 10 or 20 results, removes duplicates, and lets you download JSON, CSV or XLSX.

It runs in your normal Chrome session, only reads pages, and **never tries to solve or bypass a
CAPTCHA**. If Scholar shows a check, the run pauses and waits for you.

> Please note: Google Scholar's terms of use do not allow automated access. Keep lists short,
> keep the waits long, and stop if Google asks for a check repeatedly.

## Folder structure

~~~
scholar-batch-collector/
  manifest.json        Extension settings and permissions
  config.js            ALL selectors and defaults (edit here if Scholar changes its HTML)
  utils.js             Helpers: text cleaning, year splitting, CSV parsing
  dedupe.js            Duplicate removal + is_survey / has_pdf flags
  background.js        Service worker: runs the queue, alarms, pause/resume, notifications
  content.js           Runs on Scholar pages: detects CAPTCHA / empty page, reads results
  popup.html/.css/.js  The window you click: queries, options, controls, export
  lib/xlsx.full.min.js SheetJS 0.20.3 (bundled locally, no CDN)
  icons/               Toolbar icons
~~~

## Install (load unpacked)

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `scholar-batch-collector` folder (the one with `manifest.json`).
4. Pin the extension from the puzzle-piece menu so the icon is easy to reach.
5. After editing any file, click the circular **reload** arrow on the extension card.

## Test with 2 queries first

1. Click the extension icon. In the text box type two queries, one per line, for example:
   ~~~
   sinhala sentiment analysis
   low resource language machine translation
   ~~~
2. Leave **Results per query = 10**, **Year from = 2023**, and set the wait to `20` to `30`.
3. Press **Start**. A Scholar tab opens. About 20-30 seconds later the second query loads.
   You can close the popup; the run continues.
4. When the status says **DONE** (badge shows OK), open the popup and press **JSON**, **CSV** and **XLSX**.
   Check the file has about 20 rows and your Sinhala text looks right.
5. Try **Pause**, **Resume** and **Stop** on a second test run.

Only after this works, try a longer list or 20 results per query.

## Input

- Easiest: click **Download Excel template** (or CSV) in the popup, fill the `query` column, then drop the file onto the import box. A ready-made `import-template.csv` is also in this folder. Excel (.xlsx/.xls) files can be imported directly.
- Paste queries into the box, or choose a `.txt` file (one query per line).
- For a `.csv` file, a column named `query` is used. If there is no such header, the first column is used.
- The list is shown before you press Start. You can edit the text box after loading a file.

## CAPTCHA, errors and Resume

- A CAPTCHA, an "unusual traffic" page, or a page with no results pauses the run at once.
  You get a red `!` badge and a notification: *Please solve the check in the tab, then press Resume*.
- Solve the check yourself in the Scholar tab, then press **Resume** in the popup. It retries the same page.
- **Skip page** gives up on the problem page (for example a query that really has fewer than 10 results).
- Every problem is listed under the buttons (query, page, reason).
- Closing the Scholar tab pauses the run. Restarting Chrome also pauses it.

## What is saved

Progress is written to `chrome.storage.local` after every page, so closing the popup, a sleeping
service worker, or a crash does not lose results. Starting a new run replaces the old results
(you are asked first). Export before starting again.

## Cleaning and duplicates

- Text is trimmed, extra spaces and invisible characters removed.
- The year is taken from the grey author/venue line.
- When the run finishes (or you press Stop), duplicates are removed by normalised title
  (lowercase, no punctuation; Sinhala letters are kept). The first copy is kept and
  `matched_queries` lists every query that found it.
- `is_survey` is true when the title contains *survey*, *review* or *systematic*.
  `has_pdf` is true when a PDF link exists (only in the JSON file).

## Export columns

`title, authors, venue, year, cited_by, link, pdf_link, snippet, matched_queries, rank, is_survey`

CSV is UTF-8 with a BOM so Excel shows Sinhala correctly. XLSX is built with the bundled SheetJS.
You can export while a run is still going; the file then holds what has been collected so far.

## If Scholar changes its HTML

Open `config.js`, find `SELECTORS`, and fix the CSS selector that stopped working
(right-click a result on Scholar -> Inspect to see its class names). Reload the extension.

## Permissions

- `storage` keep progress and results
- `alarms` wake the background worker for the next page
- `notifications` tell you when a check is needed or the run is done
- `tabs` open/reload the Scholar tab and read its URL
- host `https://scholar.google.com/*` run the content script there

## Troubleshooting

- **Pauses with "No results found"** - the selector changed, or the query really has no results.
- **Pauses with "Could not read the page"** - reload the extension and try again.
- **Next page loads later than your wait time** - Chrome can fire alarms a little late. That is fine.
- Background errors: `chrome://extensions` -> the extension card -> **service worker** link.
