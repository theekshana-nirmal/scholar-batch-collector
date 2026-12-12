# Chrome Web Store listing text (copy into the dashboard)

## Name
Research Discovery Collector

## Short description (manifest, max 132 characters)
Organize your own Google Scholar and Dataset Search results for study, then export them. Not affiliated with Google.

## Single purpose
Collect and organize search results for study. Users run their own list of queries on Google Scholar and Dataset Search, then filter and export the results.

## Detailed description
Research Discovery Collector helps you organize your own searches for study. Type or import a list of queries, and it runs them one at a time in a normal browser tab, with a pause between page loads, then gathers the first results into one list. You can search within the list, filter by year, venue, format, license and more, and export what you see as XLSX, CSV or JSON. If a paper has a freely available PDF, you can save the PDFs that match your filters as one ZIP file.

It is built for small, personal searches. It works slowly on purpose and stops and asks you if Google shows a check. Nothing is sent to any server: your queries and results stay in your browser.

Not affiliated with Google. Google and Google Scholar are trademarks of Google LLC.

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
- Privacy policy URL: host PRIVACY.md publicly, e.g. https://github.com/theekshana-nirmal/scholar-batch-collector/blob/main/PRIVACY.md (or GitHub Pages).

## Wording to avoid in the listing
"scrape", "bypass", "bulk download", "unlimited". Use "organize", "collect your own results", "export".
