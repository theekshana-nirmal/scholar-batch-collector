# Security policy

## Reporting a problem

If you find a security issue, please do not open a public issue. Use GitHub's private reporting instead: open the Security tab of this repository and choose "Report a vulnerability". Include the steps to reproduce it and the browser version you used.

This is a small personal project, so replies can take a few days.

## What the extension can and cannot do

- It contacts Google Scholar and Google Dataset Search, and, only when you press Download PDFs and agree, the sites that host those PDFs. It has no server or account system.
- Results, queries and settings stay in `chrome.storage.local` on your own machine. Clear results deletes the results, and uninstalling removes everything.
- It holds no secrets or API keys, and the code loads no remote scripts.
- Permissions: `storage`, `alarms`, `notifications` and `sidePanel`, plus host access to Google Scholar and Google Dataset Search, and optional access to PDF sites that is asked for only when you press Download PDFs.
- It never tries to solve or bypass a CAPTCHA. It pauses and waits for you.

## Safeguards in the code

- Text from web pages is shown with `textContent`, never as HTML.
- Only `http` and `https` links are made clickable.
- Commands to the background worker are accepted only from the extension's own pages.
- Cells that start with `=`, `+`, `-` or `@` get a leading apostrophe in CSV and XLSX exports, so collected text cannot run as a spreadsheet formula.
- The bundled SheetJS version (0.20.3) is newer than the releases affected by the known prototype-pollution and ReDoS advisories.
