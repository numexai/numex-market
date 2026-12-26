'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  durum: () => ipcRenderer.invoke('durum'),
  cagir: (metot, ...args) => ipcRenderer.invoke('depo:cagir', metot, args),
  raporAy: (yil, ay) => ipcRenderer.invoke('rapor:ay', yil, ay),
  fotoSec: (isId) => ipcRenderer.invoke('foto:sec', isId),
  fisYazdir: (isId, mod) => ipcRenderer.invoke('fis:yazdir', isId, mod),
  yedekAl: () => ipcRenderer.invoke('yedek:al'),
  yedekGeri: () => ipcRenderer.invoke('yedek:geri'),
  klasorAc: () => ipcRenderer.invoke('klasor:ac')
});
