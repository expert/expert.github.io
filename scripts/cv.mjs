import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = 5190
const OUT = resolve('public/cv')

const CVS = [
  { track: 'games', file: 'Alexei-Cernobai-Game-Developer.pdf' },
  { track: 'fullstack', file: 'Alexei-Cernobai-Full-Stack.pdf' },
]

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      await fetch(`http://localhost:${PORT}/`)
      return
    } catch {
      await new Promise(done => setTimeout(done, 500))
    }
  }
  throw new Error('dev server did not start')
}

try {
  await waitForServer()
  mkdirSync(OUT, { recursive: true })

  for (const { track, file } of CVS) {
    execFileSync(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--no-pdf-header-footer',
      '--virtual-time-budget=8000',
      `--print-to-pdf=${resolve(OUT, file)}`,
      `http://localhost:${PORT}/#/resume/${track}`,
    ], { stdio: 'ignore' })
    console.log(`public/cv/${file}`)
  }
} finally {
  server.kill()
}
