import { spawn, type ChildProcess } from 'node:child_process'
import { createInterface } from 'node:readline'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'

export type SidecarState = 'idle' | 'starting' | 'running' | 'stopping' | 'stopped' | 'error'

export interface ReadyMessage {
  ready: boolean
  port: number
  version: string
  pid: number
}

export interface SidecarStatus {
  state: SidecarState
  port: number | null
  version: string | null
  pid: number | null
  lastError: string | null
}

function resolveBinaryName(): string {
  const extension = process.platform === 'win32' ? '.exe' : ''
  return `lab-sidecar-${process.platform}-${process.arch}${extension}`
}

function resolveBinaryPath(): string {
  const name = resolveBinaryName()

  const prodPath = join(process.resourcesPath, 'bin', name)
  if (existsSync(prodPath)) return prodPath

  const devPath = join(app.getAppPath(), 'resources', 'bin', name)
  if (existsSync(devPath)) return devPath

  throw new Error(`Sidecar binary not found: ${name}. Run npm run build:sidecar:current first.`)
}

async function waitForReady(child: ChildProcess, timeoutMs: number): Promise<ReadyMessage> {
  if (!child.stdout || !child.stderr) {
    throw new Error('Sidecar process did not expose stdout/stderr')
  }

  const stderr = createInterface({ input: child.stderr })
  stderr.on('line', (line) => {
    console.warn(`[sidecar] ${line}`)
  })

  return await new Promise<ReadyMessage>((resolve, reject) => {
    let settled = false

    const timeout = setTimeout(() => {
      if (!child.killed) child.kill('SIGKILL')
      reject(new Error(`Sidecar did not report ready within ${timeoutMs}ms`))
    }, timeoutMs)

    const stdout = createInterface({ input: child.stdout! })
    stdout.on('line', (line) => {
      if (settled) {
        console.info(`[sidecar] ${line}`)
        return
      }

      try {
        const message = JSON.parse(line) as ReadyMessage
        if (message.ready && typeof message.port === 'number') {
          settled = true
          clearTimeout(timeout)
          resolve(message)
        }
      } catch {
        console.info(`[sidecar] ${line}`)
      }
    })

    child.once('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      reject(error)
    })

    child.once('exit', (code, signal) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      reject(new Error(`Sidecar exited before ready: code=${code}, signal=${signal}`))
    })
  })
}

export class SidecarProcess {
  private child: ChildProcess | null = null
  private state: SidecarState = 'idle'
  private port: number | null = null
  private version: string | null = null
  private pid: number | null = null
  private lastError: string | null = null
  private stoppingRequested = false

  status(): SidecarStatus {
    return {
      state: this.state,
      port: this.port,
      version: this.version,
      pid: this.pid,
      lastError: this.lastError
    }
  }

  async start(): Promise<SidecarStatus> {
    if (this.child && this.state === 'running') {
      return this.status()
    }

    this.state = 'starting'
    this.lastError = null
    this.stoppingRequested = false

    try {
      const child = spawn(resolveBinaryPath(), [], {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      })

      this.child = child

      const ready = await waitForReady(child, 5000)
      this.port = ready.port
      this.version = ready.version
      this.pid = ready.pid
      this.state = 'running'

      child.once('exit', (code, signal) => {
        this.child = null
        this.port = null
        this.pid = null
        this.version = null

        if (this.stoppingRequested || (code === 0 && signal == null)) {
          this.state = 'stopped'
          return
        }

        this.state = 'error'
        this.lastError = `Sidecar exited unexpectedly: code=${code}, signal=${signal}`
      })

      return this.status()
    } catch (error) {
      this.state = 'error'
      this.lastError = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  async stop(): Promise<SidecarStatus> {
    if (!this.child) {
      this.state = 'stopped'
      this.port = null
      this.pid = null
      this.version = null
      return this.status()
    }

    this.state = 'stopping'
    this.stoppingRequested = true

    const child = this.child
    child.kill('SIGTERM')

    await new Promise<void>((resolve) => {
      let exited = false
      const timeout = setTimeout(() => {
        if (!exited) child.kill('SIGKILL')
        resolve()
      }, 3000)

      child.once('exit', () => {
        exited = true
        clearTimeout(timeout)
        resolve()
      })
    })

    this.child = null
    this.port = null
    this.pid = null
    this.version = null
    this.state = 'stopped'
    return this.status()
  }

  async health(): Promise<{ ok: boolean; statusCode: number | null; body: string | null }> {
    if (!this.port || this.state !== 'running') {
      return { ok: false, statusCode: null, body: null }
    }

    const response = await fetch(`http://127.0.0.1:${this.port}/healthz`)
    const body = await response.text()
    return { ok: response.ok, statusCode: response.status, body }
  }
}
