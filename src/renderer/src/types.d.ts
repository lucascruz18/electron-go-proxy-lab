import type { LabApi } from '../../preload'

declare global {
  interface Window {
    lab: LabApi
  }
}

export {}
