// Usage: npm run build && npx astro preview --port 4400 & then: npx -p playwright-core node scripts/og.mjs http://localhost:4400 public/og [slug ...]
// With one or more slugs, only those cards are rendered (build with SHOW_FUTURE_POSTS=1 for scheduled posts).
// (needs a Chromium install: npx playwright-core install chromium). Re-run after adding or renaming a post.
// Renders 1200x630 Open Graph cards (default + one per post, over the generated artwork in src/assets/art/) into public/og/*.jpg.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const [base, outDir, ...only] = process.argv.slice(2)
const posts = await (await fetch(base + '/api/posts.json')).json()
const fonts = fs.readdirSync(new URL('../dist/_astro', import.meta.url))
const sans = fonts.find(f => /^geist-latin-wght/.test(f)), mono = fonts.find(f => /^geist-mono-latin-wght/.test(f))
const logo = fs.readFileSync(new URL('../src/components/Logo.astro', import.meta.url), 'utf8').match(/<svg[\s\S]*<\/svg>/)[0]
  .replace(/class=\{[^}]*\}/, 'class="logo"').replace(/aria-label=\{title\}/, '').replace(/<title>\{title\}<\/title>/, '')
const artUrl = name => { try { return 'data:image/webp;base64,' + fs.readFileSync(new URL(`../src/assets/art/${name}.webp`, import.meta.url)).toString('base64') } catch { return '' } }
const html = (title, kicker, sub, art) => {
  // Keep the footer URL on one line. Long slugs overflow the 1056px content width at 24px.
  const footerPx = sub.length > 80 ? 15 : sub.length > 70 ? 18 : sub.length > 62 ? 20 : 24
  return `<!doctype html><html><head><style>
@font-face{font-family:G;src:url(${base}/_astro/${sans}) format('woff2');font-weight:100 900}
@font-face{font-family:M;src:url(${base}/_astro/${mono}) format('woff2');font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;font-family:G;color:#fff;overflow:hidden;
background:${art ? `linear-gradient(90deg,#0d0b1f 0%,rgb(13 11 31/.92) 38%,rgb(13 11 31/.35) 75%,rgb(13 11 31/.15)),url(${art}) right center/auto 100% no-repeat,` : ''}radial-gradient(70% 90% at 0% 0%,rgb(105 54 211/.85),transparent 60%),radial-gradient(60% 80% at 100% 100%,rgb(99 249 230/.5),transparent 60%),#0B0A18;position:relative}
body:before{content:'';position:absolute;inset:0;background-image:linear-gradient(rgb(255 255 255/.06) 1px,transparent 1px),linear-gradient(90deg,rgb(255 255 255/.06) 1px,transparent 1px);background-size:48px 48px}
.w{position:absolute;inset:64px 72px;display:flex;flex-direction:column}
.logo{height:56px;width:auto;align-self:flex-start}.logo-shape{fill:#63F9E6}.logo-text{fill:#C4B0FF}
.k{margin-top:auto;font:600 22px M;letter-spacing:.14em;text-transform:uppercase;color:#63F9E6}
h1{margin-top:18px;font-size:${title.length > 60 ? 54 : 64}px;line-height:1.05;letter-spacing:-.035em;font-weight:700;max-width:780px;text-shadow:0 2px 24px rgb(0 0 0/.5)}
p{margin-top:26px;font:500 ${footerPx}px M;color:rgb(255 255 255/.7);white-space:nowrap;max-width:820px}</style></head><body><div class="w">${logo}<div class="k">${kicker}</div><h1>${title}</h1><p>${sub}</p></div></body></html>`
}
const browser = await chromium.launch({ args: ['--no-sandbox'], executablePath: process.env.CHROME_PATH })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const jobs = [['default', 'Laravel &amp; Vue', 'Build modern apps with Laravel &amp; Vue.', 'laravel-vuejs.space', artUrl('hero')],
  ...posts.map(p => [p.slug, esc(p.categories.map(c => c.name).join(' · ')), esc(p.title), `laravel-vuejs.space/${p.slug} · ${p.minutes} min read`, artUrl(p.slug)])]
for (const [name, k, t, s, art] of jobs.filter(j => !only.length || only.includes(j[0]))) {
  await page.goto(base + '/robots.txt'); await page.setContent(html(t, k, s, art), { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 84 }); console.log('og', name)
}
await browser.close()
