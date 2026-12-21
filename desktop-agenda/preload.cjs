const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("partyLensDesktop", {
  restoreSession: () => ipcRenderer.invoke("auth:restore"),
  login: (email, password) => ipcRenderer.invoke("auth:login", { email, password }),
  logout: () => ipcRenderer.invoke("auth:logout"),
  readAgenda: () => ipcRenderer.invoke("agenda:read"),
  createAvailability: (body) => ipcRenderer.invoke("agenda:availability:create", body),
  deleteAvailability: (body) => ipcRenderer.invoke("agenda:availability:delete", body),
  updateReservation: (body) => ipcRenderer.invoke("agenda:reservation:update", body),
});
