# Chrome Web Store listing (copy into the dashboard)

Item ID: lihlihhdcfkjmjoinjglajfahkfheleg. Published now: 1.2.0 (Research Discovery Collector). Upload: 2.0.0.

## Package tab
Upload new package: `dist/libroo-research-collector-2.0.0.zip`. The name, version, summary and icon come from this file, so the name changes to Libroo Research Collector on upload.

## Store listing tab

- Title and summary: read from the package, nothing to type.
- Category: Education (now: Tools)
- Language: English

### Description
```
Libroo turns your list of searches into one tidy list of results.

Type or import your queries for Google Scholar (research papers), Google Dataset Search (datasets) or both. Libroo runs them one at a time in a normal browser tab, with a pause between page loads, and collects the first 10 or 20 results of each search. Then you filter the list and export it to Excel (XLSX), CSV or JSON.

Useful for students and researchers who are starting a literature review, a thesis or a project and have many searches to check.

WHAT YOU CAN DO
• Import a list of queries from CSV, Excel or a text file, or type one per line
• Limit papers to those published since a chosen year
• See each paper once: duplicates across searches are merged, with every search that found it noted
• Filter by year, venue, format, license, provider or query, and keep reviews and research papers apart
• Export exactly what matches your filters: title, authors, venue, year, citation count and links
• Save the openly available PDFs that match your filters as one ZIP file (up to 200 per run)
• Pause, resume or stop at any time. The run continues if you close the side panel
• Read it in light or dark mode

PRIVATE BY DESIGN
No account, no server, no analytics. Your queries and results stay in your browser.

PLEASE USE IT RESPONSIBLY
Libroo is built for small, personal searches. It works slowly on purpose (20 to 40 seconds between pages by default) and stops and asks you if Google shows a check. It never tries to get past it. Google Scholar's terms do not allow automated access, so how you use it is your decision and your responsibility.

NEW IN 2.0
A new name, a new look and a new helper: Libroo the otter. The panel is redesigned, with a dark mode, clearer messages when a run needs you, and an About page. Your searches, results and permissions stay the same. Libroo was called Research Discovery Collector before.

Free and open source, made by theenix.
Website: https://libroo.theenix.com/

Not affiliated with Google. Google and Google Scholar are trademarks of Google LLC.
```

### Graphic assets (remove the old images first)
| Field | File |
|---|---|
| Store icon | `extension/icons/icon128.png` |
| Screenshots, in this order | `docs/store/screenshot-1.png` to `screenshot-5.png` |
| Small promo tile | `docs/store/promo-small.png` |
| Marquee promo tile | `docs/store/promo-large.png` |
| Global promo video | leave empty |

### Additional fields
- Official URL: choose the website once it is verified in Google Search Console with your developer account. Leave as is if it is not listed.
- Homepage URL: https://libroo.theenix.com/
- Support URL: https://github.com/theekshana-nirmal/scholar-batch-collector/issues
- Mature content: off
- Google Analytics: leave empty

## Privacy tab

Single purpose:
```
Collect and organize search results for study. Users run their own list of queries on Google Scholar and Dataset Search, then filter and export the results.
```

Permission justifications:

- storage
  ```
  Saves the user's queries, settings and collected results on their device.
  ```
- alarms
  ```
  Sets the wait between page loads, so a run continues if the extension's background worker sleeps.
  ```
- notifications
  ```
  Tells the user when a run finishes or needs help, for example when Google shows a check.
  ```
- sidePanel
  ```
  Shows the main interface in the browser side panel.
  ```
- Host permission
  ```
  scholar.google.com and datasetsearch.research.google.com: reads the search results for the queries the user starts. Access to other sites is optional and used only when the user clicks Download PDFs and agrees; Chrome then asks for only the sites the PDF links point to.
  ```

- Remote code: No. SheetJS is bundled inside the extension.
- Data usage: tick only "Website content". It stays on the device and is never transmitted.
- Tick all three certifications (not sold, not used for unrelated purposes, not used for creditworthiness).
- Privacy policy URL: https://libroo.theenix.com/privacy.html

## Distribution tab
Leave as it is (public, free).

## Test instructions tab
Leave username and password empty. Additional instructions:
```
No account needed. Click the toolbar icon to open the side panel. Type one query, for example "coastal adaptation", choose Papers and press Start collecting. Results appear in the Results tab, where they can be filtered and exported.
```

## Wording to avoid in the listing
"automate", "scrape", "bypass", "bulk download", "unlimited". Use "organize", "collect your own results", "export".
