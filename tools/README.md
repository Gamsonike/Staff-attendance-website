# Site tools

These are development tools only. They are never deployed: deploy the site's top-level files, not this folder (robots.txt also disallows `/tools/`).

```
cd tools
npm install          # once: playwright-core (about 14 MB). It drives the Microsoft Edge or Chrome already installed; no browser download.
npm run capture      # rebuild the demo database, start the app on port 3107, retake every screenshot into ../images/screens
npm run assets       # favicons and the social share image (../images/og-image.jpg)
npm run config       # apply ../site.config.json (app name, site address, contact email) to every page, then run assets
npm run hero         # rebuild the homepage hero slider in ../index.html from ../data/hero-slides.json
npm run check        # links, third-party requests, contrast, sideways scrolling at 320-1920 px, keyboard order
npm run demo-db      # only the fictional demo database (written to %TEMP%\attendance-demo\demo.db)
```

## Capture: how it stays safe

- **App folder.** The app is read from `APP_DIR` (default `C:\attendance`) at its last commit (`APP_REF`, default `HEAD`), through `git archive` into `tools/.out/`. The app folder and its database are never written to. Work you have not committed in the app is not shown.
- **Demo data.** The demo database is fictional: "Demo Company", 25 invented people and phone numbers in the 555-01xx range reserved for fiction. The script refuses to write into the app folder or to any file called `attendance.db`.
- **Port.** The demo app runs on `DEMO_PORT` (default 3107). Port 3000 is refused.
- **Clock.** The demo app and the browser run on a demo clock (10:52 on the most recent weekday), so the shots look the same whenever they are taken. No `.env` file is read.
- **QR code.** The entrance QR code points to `https://attendance.example.com`, never to this machine.

After a UI change in the app: commit it there, then run `npm run capture` here. File names and sizes stay the same, so the HTML needs no change. Review every new image before committing it.

Demo sign-in for a live demo: start the app the same way the capture does, then sign in with `DEM-001` (admin) or `DEM-012` (staff) and PIN `2468`. The two-step secret for `DEM-001` is in `tools/.out/demo-credentials.json`.
