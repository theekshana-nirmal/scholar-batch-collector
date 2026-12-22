# Privacy Policy: Libroo Research Collector

Last updated: 2026-12-22

**Short version: the extension has no server, collects nothing about you and sends nothing to the author.**

## What the extension does with data
- **Your search queries, settings and collected results** are kept in your browser's local storage (`chrome.storage.local`) so a run survives closing the panel. They never leave your device. "Clear results" deletes the collected results, and uninstalling the extension removes everything.
- **One small flag** remembers that the feedback note was shown, so it does not come back. It also stays on your device.
- **Pages it contacts:** Google Scholar and Google Dataset Search (to run your searches, one page at a time), and, only when you press "Download PDFs", the publisher or repository sites that the PDF links in your results point to. Those sites see your IP address and request like any website you visit, and Chrome asks you for permission to contact them first.
- **Exports** (XLSX, CSV, JSON, ZIP) are created on your device and saved through the browser's normal download. Nothing is uploaded.

## What it does not do
No accounts, analytics, advertising, tracking, remote code, or sale or transfer of data to third parties. Humans do not read your data because the author never receives it.

## Permissions and why
- `storage`: keep your queries, settings and results locally.
- `alarms`: wait between page loads while the browser may suspend the extension.
- `notifications`: tell you when a run ends or needs you (for example a CAPTCHA).
- `sidePanel`: show the interface.
- Host access to Google Scholar and Google Dataset Search: read the result pages.
- Optional host access: requested at run time, only for the sites your PDF links point to.

## Contact
Open an issue at https://github.com/theekshana-nirmal/scholar-batch-collector/issues.
