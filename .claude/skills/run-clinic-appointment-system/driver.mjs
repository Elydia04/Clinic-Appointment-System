// Drives the running Clinic Appointment System in a headless, locally
// installed Chrome (playwright-core, no browser download).
//
//   node .claude/skills/run-clinic-appointment-system/driver.mjs <<'EOF'
//   as staff
//   nav /admin/requests
//   texts [role=tab]
//   shot requests
//   EOF
//
// One command per line (blank lines and "# comments" ignored):
//   as patient|staff        log in (first time) / switch to that user's tab
//   nav /path               open a route (relative to CAS_BASE_URL)
//   click <text>            click a button/link/tab/radio by its accessible name
//   click-css <selector>    click by CSS selector
//   fill <selector> <text>  type into an input (goes through React onChange)
//   select <selector> <val> choose a <select> option by value
//   wait <text>             wait until the text is visible (15s)
//   texts <selector>        print textContent of every match
//   attr <selector> <name>  print an attribute of the first match
//   sleep <ms>              pause (prefer `wait`)
//   shot <name>             screenshot -> shots/<name>.png (next to this file)
//   errors                  print browser console errors collected so far
// Stops at the first failing command (exit 1), always printing console errors.
//
// Env: CAS_PATIENT_EMAIL / CAS_PATIENT_PASSWORD, CAS_STAFF_EMAIL /
// CAS_STAFF_PASSWORD (required for `as`), CAS_BASE_URL (default
// http://localhost:5199), CAS_BROWSER_CHANNEL (chrome | msedge, default chrome).
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BASE = process.env.CAS_BASE_URL ?? 'http://localhost:5199'
const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url))
mkdirSync(SHOTS, { recursive: true })

const creds = {
  patient: [process.env.CAS_PATIENT_EMAIL, process.env.CAS_PATIENT_PASSWORD],
  staff: [process.env.CAS_STAFF_EMAIL, process.env.CAS_STAFF_PASSWORD],
}

const browser = await chromium.launch({ channel: process.env.CAS_BROWSER_CHANNEL ?? 'chrome', headless: true })
const sessions = {}
const errors = []
let page = null

async function login(role) {
  const [email, password] = creds[role] ?? []
  if (!email || !password) throw new Error(`set CAS_${role.toUpperCase()}_EMAIL and CAS_${role.toUpperCase()}_PASSWORD`)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const p = await ctx.newPage()
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${role}] ${m.text()}`) })
  p.on('pageerror', (e) => errors.push(`[${role}] PAGEERROR ${e.message}`))
  await p.goto(`${BASE}/login`)
  await p.fill('#email', email)
  await p.fill('#password', password)
  await p.click('button[type=submit]')
  try {
    await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 })
  } catch {
    const msg = await p.locator('[role=alert]').first().textContent().catch(() => 'no error shown')
    throw new Error(`login failed for ${role}: ${msg}`)
  }
  console.log(`  logged in as ${role} -> ${new URL(p.url()).pathname}`)
  return p
}

// Accessible-name click across the roles this app uses: exact name first,
// then "starts with" (tabs and the bell carry counts: "Completed 3",
// "Notifications, 1 unread"), then plain text.
const ROLES = ['button', 'link', 'tab', 'radio']
async function clickByName(name) {
  const prefix = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  for (const match of [{ name, exact: true }, { name: prefix }]) {
    for (const role of ROLES) {
      const loc = page.getByRole(role, match)
      if (await loc.count()) return loc.first().click()
    }
  }
  return page.getByText(name, { exact: true }).first().click()
}

const commands = {
  as: async ([role]) => { page = sessions[role] ??= await login(role); await page.bringToFront() },
  nav: async ([path]) => { await page.goto(`${BASE}${path}`); await page.waitForLoadState('networkidle').catch(() => {}) },
  click: async (args) => clickByName(args.join(' ')),
  'click-css': async ([sel]) => page.click(sel),
  fill: async ([sel, ...text]) => page.fill(sel, text.join(' ')),
  select: async ([sel, value]) => { await page.selectOption(sel, value) },
  wait: async (args) => page.getByText(args.join(' ')).first().waitFor({ timeout: 15000 }),
  texts: async ([sel]) => console.log('  ' + (await page.locator(sel).allTextContents()).map((t) => t.trim()).join(' | ')),
  attr: async ([sel, name]) => console.log('  ' + await page.locator(sel).first().getAttribute(name)),
  sleep: async ([ms]) => page.waitForTimeout(Number(ms)),
  shot: async ([name]) => { await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}${name}.png` }); console.log(`  -> shots/${name}.png`) },
  errors: async () => console.log(errors.length ? '  ' + errors.join('\n  ') : '  no console errors'),
}

const lines = readFileSync(0, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
let failed = false
try {
  for (const line of lines) {
    const [cmd, ...args] = line.split(/\s+/)
    console.log(`> ${line}`)
    if (!commands[cmd]) throw new Error(`unknown command: ${cmd}`)
    if (!page && cmd !== 'as') throw new Error('start with `as patient` or `as staff`')
    await commands[cmd](args)
  }
} catch (e) {
  failed = true
  console.log(`FAILED: ${e.message.split('\n')[0]}`)
  if (page) await page.screenshot({ path: `${SHOTS}_failure.png` }).then(() => console.log('  -> shots/_failure.png'))
} finally {
  console.log(`\nconsole errors: ${errors.length ? '\n' + errors.join('\n') : 'none'}`)
  await browser.close()
}
process.exit(failed ? 1 : 0)
