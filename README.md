# Scholar Batch Collector

A Chrome and Edge extension that runs a list of Google Scholar searches for you, one at a time, and saves the first 10 or 20 results of each into a file. I built it for my own study work, so it is slow on purpose and it stops the moment Google asks for a human check.

![Importing a sheet of queries](docs/screenshots/popup-import.png)

## What it does

- Takes a list of searches from a CSV, Excel or TXT file, or from text you paste in.
- Opens one Scholar tab and loads each search with a random 20 to 40 second gap, like someone searching by hand.
- Reads the title, link, PDF link, authors, venue, year, snippet and "Cited by" count of every result.
- Removes duplicates across searches and records which queries found each paper.
- Exports JSON, CSV (opens correctly in Excel, including Sinhala) and XLSX.

The sample screenshots use made-up data. They show the real popup, not a live run.

## Install

You need Chrome or Microsoft Edge. Nothing is published to a store, so you load the folder yourself.

1. Download or clone this repository.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Turn on Developer mode.
4. Click Load unpacked and choose the folder that contains `manifest.json`.
5. Pin the extension from the puzzle-piece menu so the icon stays visible.

After you edit any file, press the reload arrow on the extension's card.

## Your first run: test with two queries

1. Click the extension icon and type two searches, one per line:
   ```
   sinhala sentiment analysis
   low resource language machine translation
   ```
2. Keep results per search at 10 and published since at 2023. Set the wait to 20 and 30 seconds.
3. Press Start collecting. A Scholar tab opens, and the second search loads about 20 to 30 seconds later. You can close the popup while it runs.
4. When the badge says OK and the status shows Finished, export JSON, CSV and XLSX.
5. Check that you have about 20 rows and that any Sinhala text looks right.
6. On a second test run, try Pause, Resume and Stop.

Only try a longer list or 20 results per search once this works.

## Importing a sheet of queries

The easiest route is the template. In the popup, click Download Excel template (or Download CSV template), fill in the `query` column, then drop the file onto the import box.

- Excel files (.xlsx, .xls) use the sheet named Queries, or the first sheet if there is no such name.
- CSV files use the column headed `query`. Without that header, the first column is used.
- TXT files take one query per line.
- The `topic` column in the template is for your own notes and is ignored.

Two ready-made files are in this repository. `queries.txt` and `queries.csv` hold 19 example searches about fine-tuning, retrieval, small-GPU training and in-browser AI. `import-template.csv` is the blank template.

### Writing good Scholar queries

- A space means AND.
- Write OR in capitals to allow either word.
- Use "quotes" for an exact phrase.
- Use -word to leave a word out. Scholar has no NOT.
- Use intitle: to search titles only.
- Keep queries short, because Scholar cuts off long ones.

The "published since" year is added to every search for you, so you do not need to set it in Scholar's left menu.

## While it runs

![A run in progress](docs/screenshots/popup-running.png)

The queue shows each search with a coloured edge: grey is waiting, yellow is the one in progress, green is finished with its result count, and red needs you.

Progress is saved to the browser's local storage after every page. Closing the popup, a sleeping background worker or a crash does not lose results.

### CAPTCHA, empty pages and errors

If Scholar shows a CAPTCHA, an "unusual traffic" page, or a page with no results, the run pauses straight away. You get a red ! badge and a notification that says "Please solve the check in the tab, then press Resume".

The extension never tries to solve or get around a check. Solve it yourself in the Scholar tab, then press Resume. It retries the same page. Press Skip page to give up on a page, for example when a search really has fewer than 10 results. Every problem is listed with its query, page and reason.

Closing the Scholar tab pauses the run, and so does restarting the browser.

## Duplicates and flags

When the run finishes, or when you press Stop, papers are de-duplicated by normalised title: lowercase, punctuation removed. Sinhala letters are kept. The first copy stays, and `matched_queries` lists every query that found it.

- `is_survey` is true when the title contains survey, review or systematic.
- `has_pdf` is true when a PDF link exists. This flag appears in the JSON file only.

## Export columns

`title, authors, venue, year, cited_by, link, pdf_link, snippet, matched_queries, rank, is_survey`

The CSV starts with a UTF-8 byte order mark so Excel reads Sinhala correctly. You can export during a run, and the file then holds what has been collected so far.

## Project layout

~~~
manifest.json           Extension settings and permissions
config.js               Every selector and default (edit this when Scholar changes)
utils.js                Text cleaning, year splitting, CSV parsing
dedupe.js               Duplicate removal and the survey / PDF flags
background.js           Service worker: queue, alarms, pause and resume, notifications
content.js              Runs on Scholar pages and reads the results
popup.html / .css / .js The popup window
lib/xlsx.full.min.js    SheetJS 0.20.3, bundled locally (no CDN)
icons/                  Toolbar icons
queries.txt / .csv      Example query lists
import-template.csv     Blank import sheet
docs/screenshots/       Images used in this README
~~~

## If Scholar changes its HTML

Open `config.js`, find `SELECTORS`, and fix the CSS selector that stopped working. Right-click a result on Scholar and choose Inspect to see its class names. Reload the extension afterwards.

## Permissions

- `storage`: keeps progress and results.
- `alarms`: wakes the background worker for the next page. Chrome shuts the worker down after about 30 seconds idle, so timers would not survive.
- `notifications`: tells you when a check is needed or the run is done.
- `tabs`: opens and reloads the Scholar tab and reads its address.
- Host access to `https://scholar.google.com/*`: lets the content script read result pages.

Nothing leaves your browser. The only site it talks to is Google Scholar.

## Troubleshooting

- Pauses with "No results found": the query may have no results, or a selector in `config.js` is out of date.
- Pauses with "Could not read the page": reload the extension and try again.
- The next page loads later than your wait: Chrome can fire alarms a little late. This is harmless.
- Other errors: open the extension's card in the extensions page and click the service worker link to see its console.

## Please use it gently

Google Scholar's terms do not allow automated access. This tool keeps lists short, waits long between pages and stops at the first check. If Google keeps asking for checks, stop for the day. It is meant for personal study, not bulk collection.

## Credits

Excel and XLSX support comes from [SheetJS Community Edition](https://sheetjs.com), licensed under Apache 2.0.
