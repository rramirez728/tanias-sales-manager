# Tania's Pastry Sales Manager

A simple, local-first web app to track pastry and cake sales, ingredient expenses, and profit — built with plain HTML, CSS, and JavaScript. No install required.

## Getting started (easiest way)

**Double-click `OPEN-APP.bat`** — it opens the app in your default browser.

You can also double-click **`index.html`** directly.

No server or terminal needed.

## Alternative: run with a local server

If you prefer, double-click **`start-server.bat`**. It opens **http://127.0.0.1:8080** in your browser.

To stop the server, press **Ctrl+C** in the terminal window that opened.

## Using the app

1. Open the app and bookmark it in your browser
2. Use **Sales** to log what you sold
3. Use **Expenses** to log ingredient and supply costs (receipt photo optional)
4. Check **Dashboard** for earnings, spending, and charts

All data is saved in your browser on this device.

## Important notes

- **Data stays on this device/browser.** Clearing browser data will delete your records.
- **You do not need to rename the folder** — the app works as-is.
- If a folder says it is "in use," stop any running server (**Ctrl+C** in the terminal) and close Cursor before renaming. Renaming is optional.

## Pages

| Page | What it does |
|------|----------------|
| Dashboard | Earnings, spending, profit, charts, date filters |
| Sales | Record sales with product dropdown or custom items |
| Expenses | Record costs manually; attach receipt photos |

## Future features (coming soon)

- Export data to CSV
- AI receipt scanning
- Cloud sync

## File structure

```
index.html          Dashboard
sales.html          Record sales
expenses.html       Record expenses
OPEN-APP.bat        Double-click to open the app
start-server.bat    Optional local server
css/styles.css      Styling
js/                 App logic and storage
```

## Hosting (optional)

Upload this folder to [Netlify](https://www.netlify.com/) or [GitHub Pages](https://pages.github.com/) to use it on your phone. Data still stays in each device's browser.
