const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, powerMonitor } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

app.setName("LIFELOCK");
const userDir = app.getPath("userData");
const settingsPath = path.join(userDir, "settings.json");
const packaged = app.isPackaged;
const resourcesDir = packaged ? process.resourcesPath : __dirname;
const distIndex = packaged ? path.join(resourcesDir, "dist", "index.html") : path.join(__dirname, "../dist/index.html");
const powershellDir = packaged ? path.join(resourcesDir, "powershell") : path.join(__dirname, "powershell");
let mainWindow = null;
let tray = null;
let forceQuit = false;
let enforceTimer = null;

function defaults() {
  return {
    adultFilterEnabled: false,
    appBlockingEnabled: true,
    strictMode: false,
    blockedPackages: [],
    allowedPackages: [],
    customDomains: [],
    schedule: { enabled: true, start: "22:00", end: "06:30", days: [0,1,2,3,4,5,6] }
  };
}

function readSettings() {
  try {
    const stored = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    return { ...defaults(), ...stored, schedule: { ...defaults().schedule, ...(stored.schedule || {}) } };
  } catch (_) {
    return defaults();
  }
}

function writeSettings(settings) {
  fs.mkdirSync(userDir, { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), "utf8");
}

function parseMinutes(value, fallback) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || ""));
  if (!match) return fallback;
  const h = Number(match[1]), m = Number(match[2]);
  return h > 23 || m > 59 ? fallback : h * 60 + m;
}

function scheduleIsActive(schedule) {
  if (!schedule || !schedule.enabled) return false;
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const start = parseMinutes(schedule.start, 22 * 60);
  const end = parseMinutes(schedule.end, 6 * 60 + 30);
  const today = now.getDay();
  const previous = (today + 6) % 7;
  const days = Array.isArray(schedule.days) ? schedule.days : [0,1,2,3,4,5,6];
  if (start === end) return days.includes(today);
  if (start < end) return days.includes(today) && current >= start && current < end;
  if (current >= start) return days.includes(today);
  if (current < end) return days.includes(previous);
  return false;
}

function runPowerShell(script) {
  return execFileSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], {
    encoding: "utf8", windowsHide: true, timeout: 20000, stdio: ["ignore", "pipe", "pipe"]
  }).trim();
}

function runElevatedScript(fileName) {
  const scriptPath = path.join(powershellDir, fileName);
  const script = fs.readFileSync(scriptPath, "utf8");
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  const command = "$p = Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile -ExecutionPolicy Bypass -EncodedCommand " +
    encoded + "'; if ($p.ExitCode -ne 0) { exit $p.ExitCode }";
  execFileSync("powershell.exe", ["-NoProfile", "-Command", command], {
    encoding: "utf8", windowsHide: false, timeout: 120000, stdio: ["ignore", "pipe", "pipe"]
  });
}

function dnsIsSet() {
  try {
    const result = runPowerShell("(Get-DnsClientServerAddress -AddressFamily IPv4 | ForEach-Object { $_.ServerAddresses }) -contains '1.1.1.3'");
    return result.toLowerCase().includes("true");
  } catch (_) { return false; }
}

function localDate() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function wakeTimeReached(settings) {
  const parts = String(settings.wakeTime || "06:30").split(":").map(Number);
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() >= (parts[0] || 0) * 60 + (parts[1] || 0);
}

function processNames(settings) {
  return (settings.blockedPackages || [])
    .map(value => String(value).toLowerCase().replace(/[^a-z0-9_.-]/g, "").replace(/\.exe$/, ""))
    .filter(value => value && !["lifelock", "electron", "explorer", "taskmgr", "system", "svchost", "winlogon", "dwm", "services"].includes(value));
}

function enforceBlockedApps() {
  const settings = readSettings();
  if (!settings.appBlockingEnabled || (!scheduleIsActive(settings.schedule) && !(Number(settings.focusModeUntil)>Date.now()))) return;
  const names = processNames(settings);
  if (!names.length) return;
  const encoded = Buffer.from(JSON.stringify(names), "utf8").toString("base64");
  const script = "$names = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + encoded + "')) | ConvertFrom-Json; " +
    "foreach ($name in $names) { Get-Process -Name $name -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue }";
  try { runPowerShell(script); } catch (_) { }
}

function getInstalledApps() {
  const script = "Get-Process | Where-Object { $_.MainWindowTitle -and $_.MainWindowTitle.Trim().Length -gt 0 } | " +
    "Select-Object -Unique ProcessName,MainWindowTitle | ConvertTo-Json -Compress";
  try {
    const raw = runPowerShell(script);
    if (!raw) return { apps: [] };
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const unique = new Map();
    for (const item of list) {
      const name = String(item.ProcessName || "").trim();
      if (!name || ["LIFELOCK", "electron"].includes(name.toLowerCase())) continue;
      if (!unique.has(name.toLowerCase())) unique.set(name.toLowerCase(), {
        packageName: name.toLowerCase(),
        label: String(item.MainWindowTitle || name).slice(0, 70)
      });
    }
    return { apps: Array.from(unique.values()).sort((a, b) => a.label.localeCompare(b.label)) };
  } catch (_) {
    return { apps: [] };
  }
}

ipcMain.handle("windows:getInstalledApps", () => getInstalledApps());
ipcMain.handle("windows:getProtectionStatus", () => {
  const settings = readSettings();
  return {
    available: true,
    vpnRunning: dnsIsSet(),
    usageAccess: true,
    accessibilityEnabled: !!settings.appBlockingEnabled,
    adultFilterEnabled: dnsIsSet(),
    appBlockingEnabled: !!settings.appBlockingEnabled,
    strictMode: !!settings.strictMode,
    blockedCount: (settings.blockedPackages || []).length
  };
});
ipcMain.handle("windows:saveProtectionSettings", (_, incoming) => {
  const previous = readSettings();
  const settings = { ...previous, ...(incoming || {}), schedule: { ...previous.schedule, ...((incoming || {}).schedule || {}) } };
  writeSettings(settings);
  if (settings.adultFilterEnabled && JSON.stringify(previous.customDomains || []) !== JSON.stringify(settings.customDomains || [])) {
    runElevatedScript("enable-adult-dns.ps1");
  }
  enforceBlockedApps();
  return { saved: true };
});
ipcMain.handle("windows:setFocusMode", (_, payload) => { const settings=readSettings(); const until=Number(payload?.until)||0; settings.focusModeUntil=Math.max(0, Math.min(until, Date.now()+24*60*60*1000)); writeSettings(settings); return {active:settings.focusModeUntil>Date.now()}; });
ipcMain.handle("windows:requestVpnPermission", () => ({ granted: true }));
ipcMain.handle("windows:startAdultFilter", () => {
  runElevatedScript("enable-adult-dns.ps1");
  if (!dnsIsSet()) throw new Error("O DNS familiar não foi ativado. Confirme a autorização de administrador do Windows.");
  const settings = readSettings();
  settings.adultFilterEnabled = true;
  writeSettings(settings);
  return { started: true };
});
ipcMain.handle("windows:stopAdultFilter", () => {
  runElevatedScript("disable-adult-dns.ps1");
  const settings = readSettings();
  settings.adultFilterEnabled = false;
  writeSettings(settings);
  return { stopped: true };
});
ipcMain.handle("windows:openUsageAccessSettings", () => ({ message: "O Windows não requer a permissão Android de Usage Access." }));
ipcMain.handle("windows:openAccessibilitySettings", () => ({ message: "O bloqueio Windows usa monitorização de processos e não o serviço Android de acessibilidade." }));
ipcMain.handle("windows:completeWakeCheckin", (_, method) => {
  const settings = readSettings();
  settings.wakeCheckinDate = localDate();
  settings.wakeCheckinMethod = String(method || "self");
  writeSettings(settings);
  return { completed: true };
});
ipcMain.handle("windows:openBatterySettings", async () => {
  await shell.openExternal("ms-settings:powersleep");
  return { opened: true };
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 850, minWidth: 900, minHeight: 650,
    backgroundColor: "#0c1726",
    title: "LIFELOCK",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(distIndex);
  mainWindow.webContents.on("did-finish-load", triggerWakeCheckinIfNeeded);
  mainWindow.on("close", event => {
    if (!forceQuit) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  if (process.argv.includes("--hidden")) mainWindow.once("ready-to-show", () => mainWindow.hide());
}

function createTray() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#10233b"/><path d="M6 12 4 3l9 6m13 3 2-9-9 6" fill="#bd805c"/><circle cx="16" cy="17" r="11" fill="#f4d39d"/><circle cx="12" cy="15" r="2" fill="#111"/><circle cx="20" cy="15" r="2" fill="#111"/><ellipse cx="16" cy="20" rx="4" ry="3" fill="#111"/><path d="M10 25h12" stroke="#4a91ff" stroke-width="4"/></svg>';
  const icon = nativeImage.createFromDataURL("data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"));
  tray = new Tray(icon);
  tray.setToolTip("LIFELOCK — proteção ativa");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Abrir LIFELOCK", click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
    { type: "separator" },
    { label: "Sair", click: () => app.quit() }
  ]));
  tray.on("double-click", () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } });
}

function triggerWakeCheckinIfNeeded() {
  const settings = readSettings();
  if (!settings.wakeCheckinEnabled || !wakeTimeReached(settings) || settings.wakeCheckinDate === localDate()) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send("wake-checkin-required", { photoRequired: !!settings.wakePhotoRequired });
  }
}

app.whenReady().then(() => {
  createWindow();
  createTray();
  app.setLoginItemSettings({ openAtLogin: true, args: ["--hidden"] });
  enforceTimer = setInterval(enforceBlockedApps, 5000);
  enforceBlockedApps();
  powerMonitor.on("unlock-screen", () => {
    setTimeout(triggerWakeCheckinIfNeeded, 700);
  });
});

app.on("before-quit", () => {
  forceQuit = true;
  if (enforceTimer) clearInterval(enforceTimer);
});
app.on("window-all-closed", event => { });
