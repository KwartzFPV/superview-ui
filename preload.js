const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Window controls
  minimize:    ()          => ipcRenderer.send('win-minimize'),
  maximize:    ()          => ipcRenderer.send('win-maximize'),
  close:       ()          => ipcRenderer.send('win-close'),

  // Setup
  checkSetup:  ()          => ipcRenderer.invoke('check-setup'),
  runSetup:    ()          => ipcRenderer.invoke('run-setup'),
  onSetupLog:  (cb)        => ipcRenderer.on('setup-log', (_, d) => cb(d)),

  // Conversion
  convertVideo: (payload)  => ipcRenderer.invoke('convert-video', payload),
  onProgress:   (cb)       => ipcRenderer.on('convert-progress', (_, d) => cb(d)),
  removeProgressListener: () => ipcRenderer.removeAllListeners('convert-progress'),
  cancelConversion: ()     => ipcRenderer.send('cancel-conversion'),

  // Notifications
  notify: (title, body)    => ipcRenderer.send('show-notification', { title, body }),

  // Files
  selectFiles: ()          => ipcRenderer.invoke('select-files'),
  openFolder:  (p)         => ipcRenderer.send('open-folder', p),
  getFileUrl:  (p)         => ipcRenderer.invoke('get-file-url', p),
  selectOutFolder: ()      => ipcRenderer.invoke('select-out-folder'),
  openExternal: (url)      => ipcRenderer.send('open-external', url),
  getVideoMetadata: (p)    => ipcRenderer.invoke('get-video-metadata', p),
});
