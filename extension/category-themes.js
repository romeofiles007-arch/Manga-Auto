import { CATEGORIES, categoryOf } from './prompts.js'

const base = {
  bg:'#211c1a', panel:'#2e2724', pick:'#3a302b', ink:'#e9dfd3', muted:'#c2afa0',
  line:'#785f53', accent:'#e59a85', 'accent-ink':'#241714', wood:'#281f1c', gold:'#efbb93',
  action:'#e59a85', 'action-ink':'#241714', ok:'#90c4a5', warn:'#efbd75', danger:'#f5a0a3',
}
const accents = {
  saiyasat:'#e7a484', folk:'#99c4ac', drama:'#d3a9c1', comedy:'#efb07d', detective:'#a6c2d6',
  action:'#ef9892', scifi:'#8cc8cb', romance:'#e5a8be', sports:'#a8c599', food:'#edbc83', history:'#d5b0a3',
}
const art = { day:'agents/manga-studio.webp', icon:'icons/icon-128.png' }
export const CATEGORY_THEMES = Object.fromEntries(CATEGORIES.map(category => {
  const accent = accents[category.id] ?? base.accent
  return [category.id, { title:category.name, ...art, light:{ ...base, accent, action:accent } }]
}))

export const themeKey = value => categoryOf(value)?.id ?? 'mix'
export const categoryGenre = value => categoryOf(value)?.name ?? 'mix'
export const themeForGenre = value => CATEGORY_THEMES[themeKey(value)] ?? CATEGORY_THEMES.ghost

export function categoryThemeCss() {
  const rule = (id,theme,mode) => {
    const p=theme[mode]
    const selector=`html[data-category='${id}']`
    const colors=Object.entries(p).flatMap(([name,color])=>[`--${name}:${color}`,`--category-${name}:${color}`])
    // แต่ละแผนกเก็บสีประจำตัวไว้ (ตั้งใน temple.css)
    const departments=[]
    return `${selector}{${colors.concat(departments,[`--world-image:url('${theme.day}')`,`--temple-wood:${p.wood}`,`--temple-gold:${p.gold}`,`--hero-edge:${p.gold}`,`--temple-surface:${p.pick}`,`--sea-top:${p.pick}`,`--sand-deep:${p.gold}`]).join(';')}}`
  }
  // "คละทุกหมวด" (mix) ต้องมีสีด้วย — เดิมไม่มี html[data-category='mix'] ตัวแปร --category-* จึงว่าง
  // หน้าโพสต์อัตโนมัติ (#posting) ใช้ตัวแปรชุดนี้เป็นพื้นหลัง → พื้นโปร่งใส ซ้อนทับหน้าหลักจนอ่านไม่ได้
  const all=[...Object.entries(CATEGORY_THEMES),['mix',themeForGenre('mix')]]
  return all.map(([id,t])=>rule(id,t,'light')).join('\n')
}

export function applyCategoryTheme(genre, doc=document) {
  const key=themeKey(genre),theme=themeForGenre(genre)
  let style=doc.getElementById('category-theme-tokens')
  if(!style) {
    style=doc.createElement('style')
    style.id='category-theme-tokens'
    style.textContent=categoryThemeCss()
    doc.head.append(style)
  }
  doc.documentElement.dataset.category=key
  doc.querySelectorAll('.brand-icon, .stickyLogo img').forEach(image=>{ if(image.getAttribute('src')!==theme.icon) image.setAttribute('src',theme.icon) })
  const favicon=doc.querySelector('link[rel="icon"]')
  if(favicon) favicon.setAttribute('href',theme.icon)
  return key
}
