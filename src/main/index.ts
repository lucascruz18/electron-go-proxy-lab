import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { is } from '@electron-toolkit/utils'
import { SidecarProcess } from './sidecar/SidecarProcess'

const sidecar = new SidecarProcess()

function createWindow(): void {
  const win = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 760,
    minHeight: 520,
    title: 'Electron Go Proxy Lab',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

ipcMain.handle('sidecar:start', async () => sidecar.start())
ipcMain.handle('sidecar:stop', async () => sidecar.stop())
ipcMain.handle('sidecar:status', async () => sidecar.status())
ipcMain.handle('sidecar:health', async () => sidecar.health())

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('before-quit', async (event) => {
  const status = sidecar.status()
  if (status.state !== 'running') return

  event.preventDefault()
  await sidecar.stop()
  app.quit()
})
