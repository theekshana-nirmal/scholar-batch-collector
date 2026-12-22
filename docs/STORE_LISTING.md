# Chrome Web Store listing text (copy into the dashboard)

## Name
Libroo Research Collector

## Short description (manifest, max 132 characters)
Run your list of searches on Google Scholar and Dataset Search, one at a time, then filter and export. Not affiliated with Google.

## Single purpose
Collect and organize search results for study. Users run their own list of queries on Google Scholar and Dataset Search, then filter and export the results.

## Detailed description
Libroo turns your list of searches into one tidy list of results. Type or import your queries, and Libroo runs them one at a time in a normal browser tab, with a pause between page loads, then gathers the first results into one list without duplicates. You can search within the list, filter by year, venue, format, license and more, and export the matches as XLSX, CSV or JSON. If a paper has a freely available PDF, you can save the PDFs that match your filters as one ZIP file.

It is built for small, personal searches. It works slowly on purpose and stops and asks you if Google shows a check. Nothing is sent to any server: your queries and results stay in your browser.

Libroo is free and open source, made by theenix. It was called Research Discovery Collector before version 2.

Not affiliated with Google. Google and Google Scholar are trademarks of Google LLC.

## What is new in 2.0
A new name, a new look and a new helper: Libroo the otter. The panel is redesigned, with a dark mode, clearer messages when a run needs you, and an About page. Your searches, results and permissions stay the same.

## Images (in docs/store/)
- Store icon: `extension/icons/icon128.png`
- Screenshots, 1280x800: `screenshot-1.png` to `screenshot-5.png`
- Small promo tile, 440x280: `promo-small.png`
- Marquee promo tile, 1400x560: `promo-large.png`

## Permission justifications
- storage: Saves the user's queries, settings and collected results on their device.
- alarms: Sets the wait between page loads, so the run continues if the extension's background worker sleeps.
- notifications: Tells the user when a run finishes or needs help, for example when Google shows a check.
- sidePanel: Shows the main interface in the browser side panel.
- Host access (scholar.google.com, datasetsearch.research.google.com): Reads the search results on these two sites.
- Optional host access: Used only if the user clicks Download PDFs and agrees. The extension asks Chrome for permission for only the sites the PDF links point to.
- Remote code: No. SheetJS is bundled inside the extension.

## Privacy tab
- Data handled: website content (the search results the user collects). It stays on the device and is never transmitted.
- Certify: not sold, not used for unrelated purposes, not used for creditworthiness.
- Privacy policy URL: https://theekshana-nirmal.github.io/scholar-batch-collector/privacy.html

## Wording to avoid in the listing
"automate", "scrape", "bypass", "bulk download", "unlimited". Use "organize", "collect your own results", "export".
