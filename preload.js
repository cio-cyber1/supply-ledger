const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  oku: () => ipcRenderer.invoke('veri:oku'),
  yaz: (veri) => ipcRenderer.invoke('veri:yaz', veri),
  klasorAc: () => ipcRenderer.invoke('veri:klasor'),
  veriYolu: () => ipcRenderer.invoke('veri:yol'),
  disaAktar: (veri) => ipcRenderer.invoke('veri:disaAktar', veri),
  iceAktar: () => ipcRenderer.invoke('veri:iceAktar'),
  csvKaydet: (ad, icerik) => ipcRenderer.invoke('dosya:csvKaydet', { ad, icerik }),
  yazdir: () => ipcRenderer.invoke('uygulama:yazdir')
});
