const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lifelockWindows", {
  getInstalledApps: () => ipcRenderer.invoke("windows:getInstalledApps"),
  getProtectionStatus: () => ipcRenderer.invoke("windows:getProtectionStatus"),
  saveProtectionSettings: settings => ipcRenderer.invoke("windows:saveProtectionSettings", settings),
  requestVpnPermission: () => ipcRenderer.invoke("windows:requestVpnPermission"),
  startAdultFilter: () => ipcRenderer.invoke("windows:startAdultFilter"),
  stopAdultFilter: () => ipcRenderer.invoke("windows:stopAdultFilter"),
  openUsageAccessSettings: () => ipcRenderer.invoke("windows:openUsageAccessSettings"),
  openAccessibilitySettings: () => ipcRenderer.invoke("windows:openAccessibilitySettings"),
  openBatterySettings: () => ipcRenderer.invoke("windows:openBatterySettings")
});