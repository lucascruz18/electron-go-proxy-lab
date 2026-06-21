import './styles.css'

type SidecarStatus = Awaited<ReturnType<typeof window.lab.sidecar.status>>

const state = document.querySelector<HTMLSpanElement>('#state')!
const port = document.querySelector<HTMLSpanElement>('#port')!
const pid = document.querySelector<HTMLSpanElement>('#pid')!
const version = document.querySelector<HTMLSpanElement>('#version')!
const output = document.querySelector<HTMLPreElement>('#output')!

function renderStatus(status: SidecarStatus): void {
  state.textContent = status.state
  port.textContent = status.port == null ? '-' : String(status.port)
  pid.textContent = status.pid == null ? '-' : String(status.pid)
  version.textContent = status.version ?? '-'

  if (status.lastError) {
    output.textContent = status.lastError
  }
}

async function refresh(): Promise<void> {
  renderStatus(await window.lab.sidecar.status())
}

document.querySelector<HTMLButtonElement>('#start')!.addEventListener('click', async () => {
  try {
    output.textContent = 'Starting sidecar...'
    renderStatus(await window.lab.sidecar.start())
    output.textContent = 'Sidecar started.'
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : String(error)
    await refresh()
  }
})

document.querySelector<HTMLButtonElement>('#health')!.addEventListener('click', async () => {
  try {
    const result = await window.lab.sidecar.health()
    output.textContent = JSON.stringify(result, null, 2)
    await refresh()
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : String(error)
  }
})

document.querySelector<HTMLButtonElement>('#stop')!.addEventListener('click', async () => {
  try {
    output.textContent = 'Stopping sidecar...'
    renderStatus(await window.lab.sidecar.stop())
    output.textContent = 'Sidecar stopped.'
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : String(error)
    await refresh()
  }
})

refresh()
