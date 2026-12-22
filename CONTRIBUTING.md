# Contributing to Libroo

Thanks for taking a look. This is a small educational project, so the process is simple.

1. Open an issue first if you want to change behaviour, so we can agree on it.
2. Fork the repository and make your change on a branch.
3. Keep the code plain JavaScript with no build step for the extension, and comment it for beginners. That is the point of the project.
4. Keep selectors in `config.js` and keep the extension slow and polite. Pull requests that speed up searching, hide the extension from Google, or solve or bypass CAPTCHAs will not be merged.
5. Test by loading the folder unpacked (see the README) and running two queries.
6. For visual changes, follow `docs/branding/BRAND.md` and use the variables in `tokens.css`. That file, the icons and the Libroo drawings are generated: change `scripts/brand/` and run `node scripts/build-brand.mjs`.
7. Open a pull request and describe what you changed and how you tested it.

By contributing, you agree that your work is released under the MIT license in `LICENSE`.
