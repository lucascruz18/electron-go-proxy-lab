import { contextBridge, ipcRenderer } from 'electron'
import type { SidecarStatus } from '../main/sidecar/SidecarProcess'

export interface LabApi {
  sidecar: {
    start(): Promise<SidecarStatus>
    stop(): Promise<SidecarStatus>
    status(): Promise<SidecarStatus>
    health(): Promise<{ ok: boolean; statusCode: number | null; body: string | null }>
  }
}

const api: LabApi = {
  sidecar: {
    start: () => ipcRenderer.invoke('sidecar:start'),
    stop: () => ipcRenderer.invoke('sidecar:stop'),
    status: () => ipcRenderer.invoke('sidecar:status'),
    health: () => ipcRenderer.invoke('sidecar:health')
  }
}

contextBridge.exposeInMainWorld('lab', api)
