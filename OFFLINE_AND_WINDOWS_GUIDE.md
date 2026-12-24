# TARGET 90 DAYS — Offline Build, Windows Packaging & Backup Guide

## 1. Calculation Formula Reference
- Worksheet structure: `Sheet2` with 3 interconnected blocks of 60 entries each (180 total).
  - Block 1: Entries `01–60` (starts from Initial Amount, default `500`)
  - Block 2: Entries `61–120` (automatically linked to Entry `60` ending amount)
  - Block 3: Entries `121–180` (automatically linked to Entry `120` ending amount)
- Exact Excel formula implemented with `decimal.js` (`ROUND_HALF_UP`):
  - `Additional Amount = ROUND(Current Amount * Percentage% / Rounding Unit, 0) * Rounding Unit`
  - `New Amount = Current Amount + Additional Amount`
  - `Next Current Amount = Previous New Amount`

---

## 2. Offline Build Instructions

All fonts (`Plus Jakarta Sans`, `JetBrains Mono`), icons, math engine, charts, PDF generator, and Excel exporter are bundled locally. No internet connection is required at runtime.

```bash
# 1. Install dependencies (one time, while online)
npm install

# 2. Build the offline production bundle into dist/
npm run build

# 3. Serve locally offline
npx vite preview --host 127.0.0.1 --port 4173
```

Open `http://127.0.0.1:4173` in any modern Chromium browser (Edge or Chrome). The bundled Service Worker caches the app assets locally for full offline launches.

---

## 3. Windows EXE Packaging Instructions

You can wrap the built `dist/` folder as a standalone Windows desktop executable (`.exe`) using **Electron + electron-builder**.

### Option A: Electron (Portable `.exe` + NSIS Installer)

1. Install Electron tooling in the project folder:
   ```bash
   npm install -D electron electron-builder
   ```
2. Create `electron/main.cjs`:
   ```javascript
   const { app, BrowserWindow } = require('electron');
   const path = require('path');

   function createWindow() {
     const win = new BrowserWindow({
       width: 1440,
       height: 900,
       minWidth: 1024,
       minHeight: 700,
       backgroundColor: '#070D19',
       title: 'TARGET 90 DAYS',
       autoHideMenuBar: true,
       webPreferences: {
         contextIsolation: true,
         nodeIntegration: false,
       },
     });

     win.loadFile(path.join(__dirname, '../dist/index.html'));
   }

   app.whenReady().then(createWindow);
   app.on('window-all-closed', () => {
     if (process.platform !== 'darwin') app.quit();
   });
   ```
3. Add the following to `package.json`:
   ```json
   {
     "main": "electron/main.cjs",
     "scripts": {
       "build:win": "npm run build && electron-builder --win"
     },
     "build": {
       "appId": "com.target90days.app",
       "productName": "TARGET 90 DAYS",
       "directories": { "output": "release" },
       "files": ["dist/**/*", "electron/**/*"],
       "win": {
         "target": ["nsis", "portable"]
       }
     }
   }
   ```
4. Update `vite.config.ts` with `base: './'` so relative asset paths resolve cleanly inside `file://` in Electron.
5. Build the Windows EXE:
   ```bash
   npm run build:win
   ```
   The installer and portable `.exe` will appear inside the `release/` folder.

### Option B: Microsoft Edge App Mode (Zero Extra Packaging)
1. Open the locally served URL in Microsoft Edge on Windows.
2. Open **Settings and more (`...`) → Apps → Install this site as an app**.
3. Name it `TARGET 90 DAYS` to pin a standalone desktop window with Start Menu and taskbar icons.

---

## 4. Backup & Restore Instructions

All records are stored automatically in local **IndexedDB** (`target_90_days_db`). Closing and reopening the app preserves all data automatically.

### Creating a Local Snapshot
1. Go to **Backup & Restore** in the sidebar.
2. Enter an optional label and click **Create Snapshot**.
3. Snapshots are stored locally inside IndexedDB and can be restored in one click.

### Exporting a Portable JSON Backup
1. Go to **Backup & Restore**.
2. Click **Export JSON File**.
3. Save the downloaded `TARGET-90-DAYS-backup-*.json` file to an external drive or backup folder.

### Importing / Restoring a JSON Backup
1. Go to **Backup & Restore**.
2. Click **Choose Backup JSON** and select a previously exported backup file.
3. Review the validated summary (date, initial amount, rate, record counts) and click **Restore This Backup**.
