import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = 5191
const OUT = resolve(process.argv[2] ?? 'dist')
const PAGES = ['/', '/resume/', '/resume/fullstack/']
const APP = '<div id="app"></div>'

const SNAPSHOT = `(() => {
  const app = document.querySelector('#app').cloneNode(true)
  app.querySelectorAll('canvas').forEach(node => node.remove())
  const value = selector => document.head.querySelector(selector).getAttribute(selector.startsWith('link') ? 'href' : 'content')
  return {
    title: document.title,
    description: value('meta[name="description"]'),
    canonical: value('link[rel="canonical"]'),
    shareTitle: value('meta[property="og:title"]'),
    shareDescription: value('meta[property="og:description"]'),
    app: app.innerHTML,
  }
})()`

const wait = ms => new Promise(done => setTimeout(done, ms))

const until = async (check, what, tries = 60) => {
  for (let attempt = 0; attempt < tries; attempt++) {
    const value = await check().catch(() => undefined)
    if (value) return value
    await wait(500)
  }
  throw new Error(`${what} timed out`)
}

const connect = url => new Promise((done, fail) => {
  const socket = new WebSocket(url)
  const replies = new Map()
  let id = 0
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    replies.get(message.id)?.(message.result)
    replies.delete(message.id)
  }
  socket.onerror = fail
  socket.onopen = () => done({
    send: (method, params = {}) => new Promise(reply => {
      replies.set(++id, reply)
      socket.send(JSON.stringify({ id, method, params }))
    }),
    close: () => socket.close(),
  })
})

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const setTag = (html, pattern, value) => {
  if (!pattern.test(html)) throw new Error(`no tag for ${pattern}`)
  return html.replace(pattern, (_, start) => start + escape(value))
}

const fill = (template, page) => [
  [/(<title>)[^<]*/, page.title],
  [/(<meta name="description" content=")[^"]*/, page.description],
  [/(<link rel="canonical" href=")[^"]*/, page.canonical],
  [/(<meta property="og:url" content=")[^"]*/, page.canonical],
  [/(<meta property="og:title" content=")[^"]*/, page.shareTitle],
  [/(<meta property="og:description" content=")[^"]*/, page.shareDescription],
].reduce((html, [pattern, value]) => setTag(html, pattern, value), template).replace(APP, () => `<div id="app">${page.app}</div>`)

const template = readFileSync(join(OUT, 'index.html'), 'utf8')
if (!template.includes(APP)) throw new Error(`${OUT}/index.html has no empty app`)

const profile = mkdtempSync(join(tmpdir(), 'prerender-'))
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', OUT, '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const chrome = spawn(CHROME, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--window-size=1440,900',
  '--enable-unsafe-swiftshader',
  '--no-first-run',
  'about:blank',
], { stdio: 'ignore' })

try {
  await until(() => fetch(`http://localhost:${PORT}/`).then(response => response.ok), 'preview server')
  const port = await until(async () => readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0], 'chrome')

  const snapshots = []
  for (const path of PAGES) {
    const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(response => response.json())
    const tab = await connect(target.webSocketDebuggerUrl)
    const evaluate = expression => tab.send('Runtime.evaluate', { expression, returnByValue: true }).then(result => result.result.value)

    await tab.send('Network.enable')
    await tab.send('Network.setBlockedURLs', { urls: ['*googletagmanager.com*', '*google-analytics.com*'] })
    await tab.send('Page.navigate', { url: `http://localhost:${PORT}${path}` })
    await until(() => evaluate(`document.readyState === 'complete' && document.documentElement.classList.contains('ready')`), path)
    await wait(500)
    snapshots.push([path, await evaluate(SNAPSHOT)])
    tab.close()
  }

  for (const [path, page] of snapshots) {
    mkdirSync(join(OUT, path), { recursive: true })
    writeFileSync(join(OUT, path, 'index.html'), fill(template, page))
    console.log(`${path} → ${page.title}`)
  }

  writeFileSync(join(OUT, '404.html'), template.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex" />'))
} finally {
  chrome.kill()
  server.kill()
  await wait(300)
  rmSync(profile, { recursive: true, force: true })
}
