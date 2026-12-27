import { check } from './social.mjs'
import { fields, colors } from './agent.mjs'

const palettes = {
  violet: ['#f6f2ff', '#251441', '#8250eb', '#cdc3ff'],
  forest: ['#f2f6e9', '#123e33', '#277859', '#a4cf8e'],
  cobalt: ['#f0f5ff', '#091f50', '#215edc', '#97cefa'],
  amber: ['#fff6e5', '#46200c', '#bc521c', '#ffc661'],
  rose: ['#fff2f4', '#47152a', '#b12051', '#ff9598'],
  ink: ['#17191c', '#fcfafa', '#ad96fe', '#464b79'],
}
function escape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
export function validateCopy(copy) {
  check(
    copy &&
      colors.includes(copy.color) &&
      fields.every((k) => typeof copy[k] === 'string' && copy[k].trim() && copy[k].length <= 1000),
    'Complete all page fields first.',
  )
  if (copy.link) {
    let url
    try {
      url = new URL(copy.link)
    } catch {}
    check(url && ['https:', 'mailto:', 'tel:'].includes(url.protocol), 'Enter an HTTPS, mailto or tel link.')
  }
  return Object.fromEntries([...fields, 'color', 'link'].map((k) => [k, copy[k] || '']))
}
function artwork(s, landscape) {
  const layers = Array.from({ length: 26 }, (_, i) => {
    const x = Math.round(Math.sin(i * 0.11) * 145)
    return landscape
      ? `<path d="M-5 ${192 + i * 14} Q140 ${56 + i * 23} 265 ${235 + i * 12} T570 ${132 + i * 14} V620 H-5Z" fill="${s[1]}" fill-opacity=".08" stroke="${s[0]}" stroke-opacity=".5"/>`
      : `<rect x="${85 + i * 2}" y="${116 + i * 2}" width="${350 - i * 4}" height="${350 - i * 4}" rx="${60 + x / 4}" stroke="${s[0]}" stroke-width="1.7" fill="${s[1]}" fill-opacity=".04" transform="rotate(${i * 4.7} 260 291)"/>`
  }).join('')
  return `<svg viewBox="0 0 520 580" aria-hidden="true"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${s[3]}"/><stop offset="1" stop-color="${s[2]}"/></linearGradient></defs><path fill="url(#a)" d="M0 0H520V580H0Z"/><circle cx="${landscape ? 320 : 260}" cy="${landscape ? 176 : 290}" r="96" fill="${s[0]}"/>${layers}</svg>`
}
export function html(site) {
  const copy = validateCopy(site.copy)
  const c = Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, escape(v)]))
  const p = palettes[c.color]
  const landscape =
    /travel|hill|mountain|tour|hiking|landscape|coffee|tea |nature|yoga|farm|outdoor|forest|hotel|home|surf|bakery/i.test(
      site.brief,
    )
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${c.brand} • ${c.headline}</title><meta name="description" content="${c.intro}">
<style>
*{box-sizing:border-box} html{scroll-behavior:smooth}body{margin:0 auto;padding:0 6vw;background:${p[0]};color:${p[1]};font:17px/1.55 Arial,sans-serif;max-width:1580px;overflow-wrap:anywhere}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
nav,footer{display:flex;align-items:center;gap:24px;padding:28px 0;border-bottom:1px solid ${p[1]}33;font-size:14px}
b{font-size:21px;letter-spacing:-.04em;margin-right:auto}b:before{content:'';background:${p[2]};display:inline-block;width:17px;height:17px;border-radius:50% 50% 5% 50%;margin-right:9px}
header{display:grid;grid-template-columns:1.15fr 1fr;align-items:center;gap:7vw;padding:6vw 0}h1,h2,h3,p{margin:0}
h1,h2{font:${landscape ? 'normal' : '600'} clamp(44px,6.1vw,100px)/1 ${landscape ? 'Georgia,serif' : 'Arial,sans-serif'};letter-spacing:-.058em;text-wrap:balance}
p{max-width:560px;opacity:.84;margin-top:18px;text-wrap:pretty}header p{font-size:clamp(17px,1.48vw,23px)}
svg{display:block;width:100%;border-radius:${landscape ? '300px 300px 12px 12px' : '24px'}}
.cta{display:inline-block;padding:16px 24px;background:${p[1]};color:${p[0]};border-radius:50px;font-weight:600;font-size:15px;margin-top:32px}
section{display:grid;grid-template-columns:repeat(3,1fr);gap:4vw;border-top:1px solid ${p[1]}40;padding:5vw 0}small{display:inline-block;color:${p[2]};margin-bottom:28px;font-weight:bold}h3{font-size:26px;line-height:1.15;letter-spacing:-.04em}
aside{padding:6vw;background:${p[1]};color:${p[0]};border-radius:18px;margin:2vw 0}aside p{font-size:clamp(19px,2vw,32px);max-width:880px}h2{font-size:clamp(32px,4.5vw,64px)}
footer{border:none;padding:36px 0} @media(max-width:720px){header,section{grid-template-columns:1fr;gap:30px;padding:42px 0}nav{gap:12px}nav b{font-size:18px}svg{max-height:420px;width:auto;max-width:100%;margin:auto}small{margin-bottom:10px}aside{padding:32px}}
</style></head>
<body id="home"><nav><b>${c.brand}</b><a href="#offer">Explore</a><a href="#about">About</a></nav>
<header><div><h1>${c.headline}</h1><p>${c.intro}</p><a class="cta" href="${c.link || '#offer'}">${c.action} ↗</a></div>${artwork(p, landscape)}</header>
<section id="offer">${['first', 'second', 'third'].map((k, i) => `<article><small>0${i + 1} /</small><h3>${c[k]}</h3><p>${c[k + 'Detail']}</p></article>`).join('')}</section>
<aside id="about"><h2>About ${c.brand}</h2><p>${c.about}</p></aside><footer><b>${c.brand}</b><a href="#home">Back to top ↑</a></footer></body></html>`
}
