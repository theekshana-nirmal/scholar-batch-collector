<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/branding/libroo/libroo-lockup-dark.svg">
    <img src="docs/branding/libroo/libroo-lockup.svg" alt="Libroo by theenix" width="380">
  </picture>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-AB9CFF?labelColor=1E293B"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-AB9CFF?labelColor=1E293B">
  <img alt="Chrome and Edge" src="https://img.shields.io/badge/Chrome%20%7C%20Edge-side%20panel-AB9CFF?labelColor=1E293B">
</p>

# Libroo Research Collector

A free, open source side panel by [theenix](https://theenix.com) that turns your list of searches into one tidy list of results. It was called Research Discovery Collector before version 2.

> **For education and personal study only.** This is a learning project, not a product. It is not affiliated with Google, and it is not meant for commercial use or bulk data collection. See [Intended use and disclaimer](#intended-use-and-disclaimer) before you run it.

A Chrome and Edge side panel extension that runs a list of searches for you, one at a time, on Google Scholar (papers), Google Dataset Search (datasets) or both, and saves the first 10 or 20 results of each into a file. I built it for my own study work, so it is slow on purpose and it stops the moment Google asks for a human check.

![Your searches flowing into the Libroo side panel and its list of collected papers](docs/store/screenshot-1.png)

## What it does

- Lets you pick what to search: **Research Papers (Google Scholar)**, **Datasets (Google Dataset Search)** or **Both**. In Both mode each query runs on Scholar first, then on Dataset Search.
- For datasets it reads the title, provider, date, file formats (CSV, JSON, ZIP and so on), license, a description snippet, the dataset URL, the matching query and the rank. Dataset Search gives up to 20 results per query.
- Exports papers and datasets together: XLSX has a Papers sheet and a Datasets sheet, CSV downloads one file per kind (they have different columns), and JSON holds `{papers, datasets}` when both are present.
- Takes searches you type or paste, one per line, or imports them from a CSV, Excel or TXT file. Typing alone is fine; the import is optional.
- Opens one search tab and loads each page (Scholar or Dataset Search) with a random 20 to 40 second gap, so the run stays slow.
- Reads the title, link, PDF link, authors, venue, year, snippet and "Cited by" count of every result.
- Removes duplicates across searches and records which queries found each paper.
- Shows what it has collected in a reading list, and exports JSON, CSV and XLSX. CSV files open correctly in Excel, including text in other languages.
- Lets you search inside the results with several terms (all or any), filter with multi-select dropdowns (format, license, provider, venue, query), and sort.
- Can keep only datasets from a list of sites that you can edit, and can skip a failed page instead of pausing.
- Keeps your results until you clear them with the Clear results button.

It lives in the browser side panel, so it stays open while you switch between browser tabs. Three tabs keep it tidy: Searches (queries and settings), Progress (the queue) and Results (the reading list and exports). During a run, its progress shows at the top of every tab. The panel's width is set by dragging its edge; the button at the top right opens the same screen in a full browser tab when you want more room.

## Install

The easiest way is the [Chrome Web Store listing](https://chromewebstore.google.com/detail/libroo-research-collector/lihlihhdcfkjmjoinjglajfahkfheleg). It works in Chrome and Microsoft Edge. To run the source instead, load the folder yourself:

1. Download or clone this repository.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Turn on Developer mode.
4. Click Load unpacked and choose the `extension` folder (it contains `manifest.json`).
5. Pin the extension from the puzzle-piece menu, then click its icon. The panel opens on the right side of the window and stays open as you change tabs.

After you edit any file, press the reload arrow on the extension's card.

## Your first run: test with two queries

1. Click the extension icon to open the side panel and type two searches, one per line:
   ```
   climate change coastal adaptation
   sleep deprivation adolescents
   ```
2. Keep results per search at 10 and published since at 2023. Set the wait to 20 and 30 seconds.
3. Press Start collecting. A Scholar tab opens, and the second search loads about 20 to 30 seconds later. You can close the panel while it runs.
4. When the badge says OK and the status shows Finished, export JSON, CSV and XLSX.
5. Check that you have about 20 rows and that any non-English text looks right.
6. On a second test run, try Pause, Resume and Stop.

Only try a longer list or 20 results per search once this works.

## Importing a sheet of queries

You do not need a file at all, because you can type searches straight into the text box. To import a list, the easiest route is the template. In the panel, click Excel or CSV next to "Templates", fill in the `query` column, then drop the file onto the import box.

- Excel files (.xlsx, .xls) use the sheet named Queries, or the first sheet if there is no such name.
- CSV files use the column headed `query`. Without that header, the first column is used.
- TXT files take one query per line.
- The `topic` column in the template is for your own notes and is ignored.

Two ready-made files are in this repository. `samples/queries.txt` and `samples/queries.csv` hold example searches from several subjects. `samples/import-template.csv` is the blank template.

### Writing good Scholar queries

- A space means AND.
- Write OR in capitals to allow either word.
- Use "quotes" for an exact phrase.
- Use -word to leave a word out. Scholar has no NOT.
- Use intitle: to search titles only.
- Keep queries short, because Scholar cuts off long ones.

The "published since" year is added to every search for you, so you do not need to set it in Scholar's left menu.

## While it runs

The panel switches to the Progress tab when you start, and again if Scholar asks for a check.

The queue shows each search with its state: waiting, in progress (highlighted), finished with its paper and dataset counts, or "Needs you" when there is a problem. Pages that were skipped after a problem are listed under the queue. During a run, the progress bar at the top shows on every tab, and the Progress tab shows a red "!" if the run needs you.

Progress is saved to the browser's local storage after every page. Closing the panel, a sleeping background worker or a crash does not lose results. The text you typed and your settings are saved too.

### Clearing results

Open the Results tab to see the papers, export them, or clear them. Results stay in the panel after a run finishes, so you can export them later. When you want a fresh start, press Clear results above the list, then press it again to confirm. The button is disabled while a run is active, so stop the run first. Starting a new run also replaces old results, and asks you first.

### CAPTCHA, empty pages and errors

If Scholar shows a CAPTCHA, an "unusual traffic" page, or a page with no results, the run pauses straight away. (If you chose "Skip it and carry on", an empty page is skipped, and the run pauses only when several pages in a row have a problem.) You get a ! badge, a notification, and a note in the panel that says what to do next.

The extension never tries to solve or get around a check. Solve it yourself in the Scholar tab, then press Resume. It retries the same page. Press Skip page to give up on a page, for example when a search really has fewer than 10 results. Every problem is listed with its query, page and reason.

Closing the Scholar tab pauses the run, and so does restarting the browser.

## Duplicates and flags

When the run finishes, or when you press Stop, papers are de-duplicated by normalised title: lowercase, punctuation removed. Letters from any script are kept. The first copy stays, and `matched_queries` lists every query that found it.

- `is_survey` is true when the title contains survey, review or systematic.
- `has_pdf` is true when a PDF link exists. This flag appears in the JSON file only.

## Export columns

`title, authors, venue, year, cited_by, link, pdf_link, snippet, matched_queries, rank, is_survey`

The CSV starts with a UTF-8 byte order mark, so CSV files open correctly in Excel, including text in other languages. You can export during a run, and the file then holds what has been collected so far.

The Datasets view works the same way. The label above the export buttons always shows what would be saved.

## Project layout

~~~
extension/              The Chrome extension (load this folder unpacked)
  manifest.json           Extension settings and permissions
  config.js               Every selector and default (edit this when Scholar changes)
  utils.js                Text cleaning, year splitting, CSV parsing
  dedupe.js               Duplicate removal and the survey / PDF flags
  background.js           Service worker: queue, alarms, pause and resume, notifications
  content.js              Runs on Scholar pages and reads the results
  content-dataset.js      Runs on Dataset Search pages
  dataset-parse.js        Reads dataset entries
  zip.js                  Builds the PDF ZIP
  sidepanel.html/.css/.js The side panel UI
  tokens.css              Colours, type and spacing (generated)
  fonts/, images/         Bundled fonts and the Libroo drawings
  lib/xlsx.full.min.js    SheetJS 0.20.3, bundled locally (no CDN)
  icons/                  Toolbar icons (16, 32, 48 and 128 px)
  THIRD_PARTY_NOTICES.md  Licence notice for the bundled library
samples/                Example query lists and the blank import template
docs/                   Screenshots, brand kit, store images and text, site stylesheet
scripts/                Builds the brand files and store images (not needed to run the extension)
index.html, privacy.html, 404.html   The project page (GitHub Pages)
LICENSE, SECURITY.md, CONTRIBUTING.md, PRIVACY.md
~~~

## If Scholar changes its HTML

Open `config.js`, find `SELECTORS`, and fix the CSS selector that stopped working. Right-click a result on Scholar and choose Inspect to see its class names. Reload the extension afterwards.

## Permissions

- `storage`: keeps progress and results.
- `alarms`: wakes the background worker for the next page. Chrome shuts the worker down after about 30 seconds idle, so timers would not survive.
- `notifications`: tells you when a check is needed or the run is done.
- `sidePanel`: shows the interface in the browser side panel.
- Host access to `https://scholar.google.com/*` and `https://datasetsearch.research.google.com/*`: lets the content scripts read result pages.
- Optional access to PDF sites: asked for only when you press Download PDFs, and only for the sites your PDF links point to.

Nothing leaves your browser. It talks to Google Scholar and Dataset Search, and, only if you download PDFs, to the sites hosting them.

## Troubleshooting

- Pauses with "No results found": the query may have no results, or a selector in `config.js` is out of date.
- Pauses with "Could not read the page": reload the extension and try again.
- The next page loads later than your wait: Chrome can fire alarms a little late. This is harmless.
- Other errors: open the extension's card in the extensions page and click the service worker link to see its console.

## Intended use and disclaimer

This project exists to show how a Manifest V3 extension, a side panel, alarms and local storage fit together, and to help with small, personal literature searches for study. That is the use it is built for. The points below are requests about responsible use; they do not change the MIT license.

- It is for education and personal study. Please do not use it commercially, resell its output, or collect data in bulk.
- Google Scholar's terms of service do not allow automated access. Whether and how you use this tool is your decision and your responsibility. Read [Google's terms](https://policies.google.com/terms) first.
- The extension is deliberately slow, keeps lists short, never tries to solve or bypass a CAPTCHA, and stops at the first check. Do not change it to do otherwise. If Google keeps asking for checks, stop for the day.
- Google and Google Scholar are trademarks of Google LLC. This project is independent and is not affiliated with, endorsed by or sponsored by Google.
- The software comes with no warranty. The author is not liable for blocked accounts, lost data or any other consequence of using it. The full wording is in the [license](LICENSE).

## Privacy

See [PRIVACY.md](PRIVACY.md) for the full policy.

Everything stays in your browser. The extension talks only to Google Scholar and Google Dataset Search (plus, if you press Download PDFs, the sites hosting those PDFs, after Chrome asks your permission), has no server and no analytics, and stores queries and results in the browser's local storage. Clear results deletes the results, and uninstalling removes everything. It asks for no account and no API key.

## Security

The code loads no remote scripts, keeps its permissions small, and treats collected text as untrusted (for example, spreadsheet cells that start with `=` are neutralised on export). To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

Issues and pull requests are welcome if they fit the educational goal. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Feedback and support

- Like it? [Star it on GitHub](https://github.com/theekshana-nirmal/Libroo) or [leave a rating or review](https://chromewebstore.google.com/detail/libroo-research-collector/lihlihhdcfkjmjoinjglajfahkfheleg/reviews).
- Have an idea? [Request a feature](https://github.com/theekshana-nirmal/Libroo/issues/new?template=feature_request.md).
- Something wrong? [Report a problem](https://github.com/theekshana-nirmal/Libroo/issues/new?template=bug_report.md).

## License

The code is released under the [MIT License](LICENSE). The Libroo name, character and logo files in `docs/branding/`, `docs/store/`, `docs/icons/`, `extension/images/` and `extension/icons/` belong to the author and are not covered by that license, so please replace them if you publish your own fork.

## Credits

Excel and XLSX support comes from [SheetJS Community Edition](https://sheetjs.com), licensed under Apache 2.0. The fonts are Nunito and Plus Jakarta Sans, under the SIL Open Font License. See [THIRD_PARTY_NOTICES.md](extension/THIRD_PARTY_NOTICES.md).
