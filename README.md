# Supply Ledger

Supply Ledger is a production and finance tracker for small garment (denim and apparel) workshops. It keeps track of production batches, fabric and garment stock, sales, customer accounts, cheques and daily cash, in one place.

It ships as a desktop app built with Electron and as a static web app that runs in the browser. Data stays on the device by default.

> **UI language: Turkish.** The interface is written in Turkish for Turkish workshops. The project name and this README are in English; source identifiers and code comments are mostly Turkish.

![Dashboard](docs/panel.png)

| Production batches | Stock |
| --- | --- |
| ![Production batches](docs/uretim.png) | ![Stock](docs/stok.png) |

## Who it is for

Owners and office staff of small cut-and-sew workshops who want to see batches, stock, receivables and cheque due dates without a full ERP system.

## Features

- **Dashboard (Panel):** cash on hand, monthly sales, amounts to be collected, stock on hand, a 12-month sales chart, stock distribution, and alerts for cheques that are due soon or overdue.
- **Production batches (Üretim / Partiler):** create and follow production batches (cutting lots), each with its own detail page.
- **Stock (Stok Takibi):** stock on hand, listed by product series.
- **Sales (Satışlar):** record sales with cash, bank transfer, cheque or open-account (credit) payment.
- **Customers and ledger (Müşteriler / Cari):** customer balances and payments. Lists can be exported as CSV, which opens in Excel.
- **Cheques (Çek Takibi):** track cheques through their statuses (waiting, collected, paid, endorsed, bounced) with due-date reminders.
- **Cash book (Kasa · Gelir/Gider):** income and expense entries with a cash and bank view.
- **Settings (Ayarlar):** company name, currency and cheque reminder days; load demo data; export a backup (JSON) and restore from one; delete all data.
- **Keyboard shortcuts:** Ctrl+S opens a new sale, Ctrl+K opens a new cutting batch.
- **Automatic saving:** every change is saved immediately. The desktop app also keeps a daily backup of the last 30 days.
- **Optional cloud sync:** the code for sign-in, workshop codes and two-way sync with Supabase is included but disabled until you configure it (see below).

## Running it

### Desktop (Electron)

```bash
npm install
npm start
```

Requires Node.js with npm. `npm install` pulls in Electron as a development dependency.

### Web (static)

The app is plain HTML, CSS and JavaScript with no build step. Serve the `src/` folder over HTTP (service workers do not run from `file://`):

```bash
python -m http.server 8000 --directory src
```

Then open `http://127.0.0.1:8000/index.html`. In the browser the data is stored in IndexedDB.

### First run

Open **Ayarlar** and choose **Demo Verileri Yükle** to fill the app with sample data, or start entering your own records right away.

## Where data is stored

| Version | Location |
| --- | --- |
| Desktop (Electron) | `%APPDATA%\kot-takip\veri\veri.json`, daily backups in `veri\yedekler\` |
| Web (browser) | IndexedDB database `kot-takip` in the browser profile |
| Optional cloud sync | Supabase project you configure; nothing is sent while cloud is not configured |

The desktop data folder keeps the internal name `kot-takip` on purpose, so that data from earlier versions of the app stays available. Use **Ayarlar > Yedek Al** to export a backup file at any time.

## Optional cloud sync (Supabase)

Cloud sync is off by default. The repository does not contain any Supabase address or key. To turn it on for your own project:

1. Set `url` and `anonAnahtar` in `src/js/bulut-ayar.js` (use the project's public anon key only, never the service_role key).
2. Add your project's address to the `connect-src` directive of the Content-Security-Policy meta tag in `src/index.html`.
3. Enable row-level security on every table in your Supabase project. The anon key is meant to be public; row-level security is what protects the data.

If the settings are left empty, the app runs in local mode only and makes no network requests.

## Project structure

```
supply-ledger/
├── main.js              Electron main process (window, data file, backups, IPC)
├── preload.js           Safe bridge between the window and the main process
├── package.json
├── docs/                Screenshots used in this README
└── src/                 The app (same code runs in Electron and in the browser)
    ├── index.html       Entry page and CSP
    ├── css/styles.css
    ├── uygulama.webmanifest, sw.js, _headers, _redirects   PWA and hosting files
    ├── ikon/, icon.png  App icons
    └── js/
        ├── app.js       Startup, navigation, layout
        ├── depo.js      Storage layer (Electron file or IndexedDB)
        ├── store.js     In-memory state
        ├── islemler.js  Forms and business actions
        ├── bulut.js, bulut-ayar.js, oturum.js, senkron.js, gorsel.js, aktarma.js
        │                Optional cloud layer (disabled by default)
        ├── demo.js      Demo data
        └── views/       One file per screen (panel, uretim, stok, satis, cari, cek, kasa, ayarlar)
```

## Limitations

- The Electron version in `package.json` was pinned when this repository was prepared; the desktop build has not been re-run against it yet.
- This snapshot has no automated test suite. The screenshots were taken from the web version with demo data.
- Packaging for distribution (installers) is not configured; the project runs from source.
- Cloud sync code is included but was not exercised against a live Supabase project in this snapshot.

## License

MIT. See [LICENSE](LICENSE).
