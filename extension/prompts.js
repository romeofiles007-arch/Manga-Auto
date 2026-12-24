import { ART_STYLES, CATEGORIES, DEFAULT_ART_STYLE, TOPIC_SEEDS, PAGE_RULE, artStyleId } from './manga-content.js'
export { ART_STYLES, CATEGORIES, TOPIC_SEEDS }
/**
 * prompt ของขั้นหัวข้อ + บทพากย์ — ใช้ร่วมกันทั้งแผงข้างของ extension และ pipeline/ (Node)
 * จึงต้องเป็นฟังก์ชันล้วน ไม่แตะไฟล์หรือ API ของ Chrome — ผู้เรียกเป็นคนอ่าน Blueprint มาส่งให้
 *
 * Blueprint คือแหล่งความจริงเดียวของกติกาทั้งหมด — ส่งไปทั้งฉบับทุกครั้ง ไม่สรุปย่อ
 */
export const BLUEPRINT_FILE = 'VDO Concept.txt' // Blueprint (V1 Manga Auto)

const LANG = {
  th: {
    name: 'ภาษาไทย',
    // ไทยไม่เว้นวรรคระหว่างคำ → นับเป็น "คำ" แบบไทย ไม่ใช่ token อังกฤษ
    unit: 'คำ',
    // พ.ย. 2026 ผู้ใช้: "สาระน้อย ไม่มีจังหวะให้ติดตาม" — บุรุษที่ 2 ทำให้ตัวเอกเป็น "คุณ" ไม่มีชื่อ ไม่มีเดิมพัน
    person: 'เล่าแบบนักเล่าเรื่อง บุรุษที่ 3 — ตัวเอกมีชื่อ เรียกด้วยชื่อหรือ "เขา/นาง" · ห้ามให้ "คุณ" เป็นตัวเอกหรือคนในเรื่อง (ห้ามแบบ "คุณยืนอยู่กลางลาน") · ใช้ "คุณ" ได้เฉพาะตอนหันมาถามคนดูสั้นๆ ไม่เกิน 1–2 ครั้ง · ไม่ใช้ "ผม/ฉัน"',
  },
  en: {
    name: 'English',
    unit: 'words',
    person: 'third-person storyteller — the hero has a name ("he"/"she"); never make "you" the character in the story; "you" only for a brief question to the viewer (1–2 times at most); never "I"',
  },
}

/** ชื่อภาษาเป็นภาษาไทย สำหรับข้อความในคำสั่ง (ปก โพสต์ ฯลฯ) */
export const LANG_LABEL = { th: 'ภาษาไทย', en: 'ภาษาอังกฤษ' }

/**
 * หมวดคลิป 5 หมวด — แนวที่มังงะญี่ปุ่นเคยมีจริง ตรงกับ "หมวดคลิป" ใน Blueprint · ใช้เป็นแนว (genre) ในแผงข้าง/autopilot ด้วย
 * 'mix' = สุ่มคละหมวด · ผีไทยเป็นหมวดหลัก (ชื่อแอป "Manga Auto")
 *   ghost    — ผีไทย 3 มุม (GHOST_ANGLES): ผีพื้นบ้าน · ผีกรรมตามสนอง · ผีเรื่องเล่าร่วมสมัย
 *   saiyasat — ไสยศาสตร์ ของขลัง หมอผี พระธุดงค์เจอของเฮี้ยน
 *   folk     — นิทานพื้นบ้าน จักรๆ วงศ์ๆ (นิทานที่หมดลิขสิทธิ์แล้ว หรือแต่งใหม่)
 *   drama    — ดราม่าชีวิตสอนใจ กรรมตามสนองแบบไม่มีผี
 *   comedy   — ตลกบ้านทุ่ง จบด้วยมุกปิดแทนประโยคสอนใจ
 * palette = ชุดสีของหมวด (hex 8–12 สี) — ภาพในคลิปลดสีให้อยู่ในชุดนี้ตอนแปลงเป็นงานพิมพ์ (inkify)
 *   ผี/ไสย = โทนมืดแต่สดแบบปกผีเล่มละบาท (แดงเลือด เขียวป่า ม่วงกลางคืน ดำหมึก + สีสดตัด: ฟ้าแสงจันทร์/ทองของขลัง + ขาวสะอาด)
 *   นิทาน/ดราม่า/ตลก = โทนสว่างสดแบบปกนครไทย (เหลือง ชมพู ฟ้า เขียว แดง ดำหมึก ขาวสะอาด)
 *   ไม่มีสีกระดาษเก่า/ครีมในชุดสี — inkify ดึงสีเข้าหาชุดนี้ สีครีมจะดึงส่วนขาวให้เหลือง (ผู้ใช้ตัดสิน 22 พ.ย.: ภาพต้องไม่ออกเหลือง)
 */
export const GHOST_ANGLES = ['folk', 'karma', 'modern']
export const GHOST_ANGLE_LABELS = {
  folk: 'ผีพื้นบ้าน — ผีตามความเชื่อชาวบ้าน ฉากหมู่บ้านบนเขา ศาลเจ้าริมป่า และบ้านญี่ปุ่นเก่า',
  karma: 'ผีกรรมตามสนอง — คนทำผิด (ชู้ ฆ่า โกง โลภ) แล้วผีกลับมาทวง',
  modern: 'ผีเรื่องเล่าร่วมสมัย — ชานชาลาร้าง ทางเดินโรงเรียน หรือถนนญี่ปุ่นหลังรถไฟเที่ยวสุดท้าย',
}

/**
 * ชื่อหมวดรุ่นเก่าที่เคยบันทึกไว้ → รหัสหมวดปัจจุบัน
 * Manga Autoเริ่มใหม่ ยังไม่เคยเปลี่ยนชื่อหมวด จึงว่าง (เปลี่ยนชื่อหมวดเมื่อไรให้ใส่ชื่อเดิมไว้ที่นี่)
 */
export const RETIRED_GENRES = {}

/** แนวคลิปในแผงข้าง = ชื่อหมวด (ใช้ตรวจค่าที่ผู้ใช้เลือก และเป็นหมวดของเพจ) */
export const GENRES = CATEGORIES.map((c) => c.name)

const shuffle = (list) => {
  const pool = [...list]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}

/**
 * ความเข้มข้น (ตั้งค่าคลิป → "ความเข้มข้น") — ใช้กับหมวดผีไทยและไสยศาสตร์เท่านั้น
 *   light  เบา — หลอนด้วยบรรยากาศ เงา เสียง ดูได้ทั้งบ้าน
 *   medium กลาง — หน้าผีชัดแบบเล่มละบาท จังหวะสะดุ้ง 1 ครั้ง (ค่าตั้งต้น)
 *   strong เข้ม — ผีเผชิญหน้าใกล้ๆ ผลกรรมหนัก แต่ยังอยู่ในกติกาความรุนแรงเหมือนทุกระดับ
 *   random สุ่มต่อคลิป — เลือกตอนเริ่มคลิปแล้วจำไว้ในโปรไฟล์ของคลิป ทั้งหัวข้อ บท และภาพใช้ระดับเดียวกัน
 */
export const SCARE_LEVELS = {
  light: { label: 'เบา' },
  medium: { label: 'กลาง' },
  strong: { label: 'เข้ม' },
  random: { label: '🎲 สุ่ม' },
}
const SCARE_PICKS = ['light', 'medium', 'strong']
/** ค่าที่ตั้ง → ระดับของคลิปนี้ ('light' | 'medium' | 'strong') — 'random' สุ่มตอนเรียก · ไม่รู้จัก = กลาง */
export const resolveScare = (level, rand = Math.random) =>
  level === 'random' ? SCARE_PICKS[Math.min(2, Math.floor(rand() * 3))] : SCARE_PICKS.includes(level) ? level : 'medium'

/** หมวดที่ใช้ความเข้มข้น — 'mix'/ว่าง = ยังไม่รู้หมวด นับว่าใช้ (อาจได้หัวข้อผี) */
const SCARY = new Set(['saiyasat'])
export const scareApplies = (category) => {
  const c = categoryOf(category)
  return SCARY.has(c?.id)
}

const SCARE_TEXT = {
  light: { script:'- เผยอุปสรรคเร็ว ใช้ความเข้าใจผิดที่แก้ได้', image:'- ใช้ระยะกว้างและสีหน้าตัวละคร' },
  medium: { script:'- เพิ่มแรงกดดันจากเวลาและผลของการตัดสินใจ', image:'- สลับภาพกว้างกับช่องเล็กของมือและสายตา' },
  strong: { script:'- ให้แผนแรกพลาดและให้ตัวละครมีทางเลือกสุดท้าย', image:'- ใช้เงาหนักและช่องตัดฉับพลัน เน้นผลลัพธ์ผ่านสีหน้า' },
}
const SCARE_LIMITS = '- ใช้ความลุ้นผ่านเวลา ฉาก และการตัดสินใจ ห้ามภาพเปลือยหรือความรุนแรงโจ่งแจ้ง'

export const CAST_GROUPS = [
  { id:'people', label:'ตัวละครทั่วไป', note:'มังงะร่วมสมัย' },
  { id:'role', label:'อาชีพและเครื่องแบบ', note:'สถานีและสนามกีฬา' },
  { id:'folk', label:'แฟนตาซีและย้อนยุค', note:'โลกสมมติและญี่ปุ่นยุคอดีต' },
]
export const CAST = [
  {id:'ren',group:'role',name:'เร็น',look:'นายสถานีชายวัยกลางคน ผมสั้นแซมหงอก หมวกทางการ เสื้อครีม กางเกงกรม'},
  {id:'mio',group:'people',name:'มิโอะ',look:'หญิงวัยทำงาน ผมดำประบ่า เสื้อกันฝนสีอ่อน ร่มเข้ม'},
  {id:'rin',group:'role',name:'ริน',look:'นักวอลเลย์บอลมหาวิทยาลัยหญิง ผมสั้นดำ กิ๊บขาว เสื้อกีฬาแถบดำ'},
  {id:'mei',group:'role',name:'เมย์',look:'นักวอลเลย์บอลมหาวิทยาลัยหญิง ตัวสูง ผมดำหางม้าสูง เสื้อกีฬาแถบดำ'},
  {id:'haru',group:'people',name:'ฮารุ',look:'ชายหนุ่มผมหยักสั้น แว่นกลม เสื้อเชิ้ตพับแขน กระเป๋าผ้า'},
  {id:'yui',group:'people',name:'ยุย',look:'หญิงสาวผมบ๊อบ เสื้อคลุมถัก และกล้องฟิล์ม'},
  {id:'ken',group:'folk',name:'เคน',look:'ช่างทำกระดาษ ผมผูกต่ำ ชุดทำงานทอมือญี่ปุ่นยุคสมมติ'},
  {id:'ao',group:'folk',name:'อาโอ',look:'นักเดินทาง เสื้อคลุมเข้ม ผ้าพันคออ่อนและสมุดทำแผนที่'},
  {id:'sora',group:'people',name:'โซระ',look:'ชายหนุ่มผมสีน้ำตาลเข้มสั้น เสื้อแจ็กเก็ตสีฟ้าหม่น กระเป๋าสะพาย'},
  {id:'aki',group:'people',name:'อากิ',look:'หญิงสาวผมสั้นสีน้ำตาลแดง เสื้อเชิ้ตสีเขียวมะกอก กระโปรงกรม'},
  {id:'nana',group:'people',name:'นานะ',look:'เด็กหญิงผมดำรวบสองข้าง เสื้อคาร์ดิแกนสีชมพู กระเป๋าเป้เหลือง'},
  {id:'kai',group:'people',name:'ไค',look:'เด็กชายผมดำยุ่ง เสื้อฮู้ดสีฟ้า กางเกงขาสั้นสีน้ำตาล'},
  {id:'tomo',group:'people',name:'โทโมะ',look:'ชายสูงวัยผมหงอกสั้น แว่นกรอบเหลี่ยม เสื้อกั๊กสีน้ำตาล'},
  {id:'hana',group:'people',name:'ฮานะ',look:'หญิงสูงวัยผมหงอกมวยต่ำ เสื้อคลุมสีม่วงอ่อน ถือถุงผ้า'},
  {id:'niko',group:'people',name:'นิโกะ',look:'หญิงสาวผมหยักศกสีดำประบ่า เสื้อแจ็กเก็ตสีส้ม กระเป๋ากล้อง'},
  {id:'ryo',group:'people',name:'เรียว',look:'ชายวัยทำงานผมดำเรียบ แว่นตาทรงรี เสื้อเชิ้ตขาวและเสื้อกั๊กกรม'},
  {id:'kota',group:'role',name:'โคตะ',look:'นักปั่นส่งของชายวัยหนุ่ม ผมดำสั้น หมวกจักรยานสีส้ม แจ็กเก็ตสีฟ้า'},
  {id:'maki',group:'role',name:'มากิ',look:'หญิงเชฟร้านราเมน ผมสั้นสีน้ำตาล ผ้าคาดผมแดง เสื้อเชฟสีขาวและผ้ากันเปื้อนกรม'},
  {id:'taku',group:'role',name:'ทาคุ',look:'ชายช่างซ่อมวัยกลางคน ผมหยักสีดำ เสื้อช่างสีเขียวเข้ม กระเป๋าเครื่องมือ'},
  {id:'saki',group:'role',name:'ซากิ',look:'หญิงแพทย์วัยทำงาน ผมดำรวบต่ำ เสื้อกาวน์สีขาว เสื้อด้านในสีฟ้า'},
  {id:'yuna',group:'role',name:'ยูนะ',look:'นักเรียนหญิงมัธยม ผมดำหางม้าต่ำ ชุดนักเรียนสีกรม ผ้าพันคอแดง'},
  {id:'daichi',group:'role',name:'ไดจิ',look:'นักบาสเกตบอลชายวัยมหาวิทยาลัย ผมสั้นดำ เสื้อกีฬาสีส้มและกรม'},
  {id:'rei',group:'folk',name:'เรย์',look:'นักทำแผนที่หนุ่มผมดำสั้น เสื้อกั๊กเขียวเข้ม เสื้อเชิ้ตครีม เข็มทิศทองเหลือง'},
  {id:'kiri',group:'folk',name:'คิริ',look:'นักเดินทางหญิงผมสั้นสีดำ เสื้อคลุมสีคราม สายคาดกระเป๋าหนังสีน้ำตาล'},
]
export const CAST_BY_ID = new Map(CAST.map((c) => [c.id, c]))
export const castById = (id) => CAST_BY_ID.get(String(id ?? '').trim()) ?? null
export const castOfGroup = (group) => CAST.filter((c) => c.group === group)

/**
 * คำสั่งให้ ChatGPT วาดแผ่นตัวละครหนึ่งตัว — พื้นขาว ตัวเดียว ไม่มีฉาก ไม่มีตัวหนังสือ
 * ที่ต้องย้ำว่าพื้นขาวและตัวเดียว: รูปนี้จะถูกแนบให้ Flow เป็นแบบของ "คนคนนี้"
 * ถ้ามีฉากหรือมีคนอื่นติดมา Flow จะลอกฉากหรือลอกคนผิดตัวไปใส่ในภาพของเรื่อง
 * ที่ต้องห้ามตัวหนังสือ: กฎ 7 ของ Blueprint ห้ามตัวหนังสือในภาพ ถ้าแผ่นมีป้ายชื่อ Flow จะวาดป้ายติดมาด้วย
 */
/**
 * กลุ่มตัวละคร → หมวดของภาพอ้างอิงลายเส้น (Style Kit) ที่ควรแนบไปด้วย
 * ผู้ใช้ (23 พ.ย. 2026): "แนบสไตล์ที่เราต้องการไปด้วย" — ลายเส้นก็เหมือนหน้าตัวละคร
 * บอกเป็นตัวหนังสือไม่พอ ต้องให้ ChatGPT เห็นของจริง ไม่งั้นได้อนิเมะหรือลายเส้นดิจิทัลกลับมา
 */
export const CAST_STYLE_CATEGORY = { people: 'drama', role: 'drama', ghost: 'ghost', charm: 'saiyasat', folk: 'folk', comedy: 'comedy' }
export const castStyleCategory = (member) => CAST_STYLE_CATEGORY[(typeof member === 'string' ? castById(member) : member)?.group] ?? 'drama'

export function castSheetPrompt(member, { artStyle = DEFAULT_ART_STYLE, styleRefs = [] } = {}) {
  const c = typeof member === 'string' ? castById(member) : member
  if (!c?.look) return ''
  const style = ART_STYLES[artStyleId(artStyle)]
  // ภาพอ้างอิงที่แนบไปจริง — พูดถึงเฉพาะภาพที่แนบ และย้ำว่าเอาแค่ลายเส้น ไม่ใช่เอาตัวละครหรือฉากในภาพ
  const refs = styleRefs.length
    ? `\nรูปที่แนบมา ${styleRefs.length} รูป (${styleRefs.join(', ')}) เป็น **ภาพอ้างอิงลายเส้นเท่านั้น** — ให้ดูวิธีลงเส้นหมึก การแรเงา และวิธีลงสีจากภาพเหล่านี้ แล้ววาดตัวละครข้างบนด้วยลายเส้นแบบเดียวกัน
- ห้ามลอกตัวละคร ฉาก หรือองค์ประกอบใดๆ จากภาพอ้างอิงมาใส่ในแผ่นแบบ และห้ามเลียนสีพื้นหรือโทนกระดาษของภาพอ้างอิง — พื้นหลังของแผ่นแบบต้องขาวสะอาด\n`
    : ''

  return `วาดแผ่นแบบตัวละคร (character model sheet) 1 ภาพ สำหรับตัวละครตัวนี้ตัวเดียว

ตัวละคร: ${c.name}
หน้าตาและชุด: ${c.look}
${refs}
ข้อกำหนดของภาพ — สำคัญมาก ทำให้ครบทุกข้อ:
- ในภาพมี **ตัวละครตัวนี้คนเดียว** วาดซ้ำ 3 ท่าเรียงกันในภาพเดียว: ① เต็มตัวหันหน้าตรง ② เต็มตัวหันด้านข้าง ③ ครึ่งตัวเห็นหน้าชัด
- ทั้ง 3 ท่าต้องเป็น **คนเดียวกันเป๊ะ** — ทรงผม สีเสื้อ สีผ้านุ่ง ของติดตัว และสัดส่วนต้องเหมือนกันทุกท่า
- **พื้นหลังสีขาวเรียบล้วน** ไม่มีฉาก ไม่มีห้อง ไม่มีต้นไม้ ไม่มีเงาทอดบนพื้น
- **ห้ามมีตัวหนังสือ ตัวเลข ป้ายชื่อ ลูกศร หรือลายน้ำในภาพเด็ดขาด**
- ห้ามมีคนอื่น สัตว์ หรือสิ่งของที่ไม่ได้อยู่ในคำบรรยายข้างบนโผล่เข้ามาในภาพ
- ยืนเต็มตัวเห็นตั้งแต่ศีรษะถึงเท้า ไม่ตัดขา ไม่ตัดศีรษะ

${style.sheet ?? style.flow}

ตอบกลับเป็นรูปภาพเท่านั้น ไม่ต้องอธิบาย`
}

/**
 * ให้ ChatGPT เลือกตัวละครจากคลัง แทนการคิดหน้าใหม่ทุกคลิป — นี่คือจุดที่คลังเริ่มมีผลจริง
 * เขียน CAST:<id> กำกับไว้ใน Character Bible เพื่อให้โปรแกรมรู้ว่าต้องแนบแผ่นแบบของใครให้ Flow
 * ส่งไปเฉพาะตัวที่ "มีแผ่นแบบแล้ว" — ถ้าบอกชื่อตัวที่ยังไม่มีรูป เราก็แนบไม่ได้ แล้วจะกลายเป็นสัญญาลอยๆ
 */
export function castingRule(available = []) {
  if (!available.length) return ''
  const list = available.map((c) => `  · CAST:${c.id} = ${c.name} — ${c.look}`).join('\n')
  return `**เลือกตัวละครจากคลังตัวละครที่มีแผ่นแบบไว้แล้ว (สำคัญมาก — ทำให้หน้าตัวละครไม่เปลี่ยนข้ามช็อต)**
คลังนี้มีแผ่นแบบตัวละครวาดไว้แล้ว และระบบจะแนบรูปแผ่นแบบไปให้คนวาดภาพด้วย ตัวละครในคลังจึงออกมาเหมือนเดิมทุกช็อตทุกคลิป
- ตัวละครของคลิปนี้ให้ **เลือกจากคลังก่อนเสมอ** เลือกตัวที่ใกล้กับบทที่สุด ไม่ต้องตรงเป๊ะทุกข้อ
- ใน Character Bible ให้เขียนรหัสคลังต่อท้ายบรรทัดหัวข้อของตัวละครแต่ละตัวแบบนี้: \`@hero = ทิดเอก ชายหนุ่มผู้เช่าหอพัก [CAST:man_young]\`
- แล้วเขียนหน้าตา ชุด และสีตาม "หน้าตาและชุด" ของตัวที่เลือกจากคลัง ไม่ต้องคิดใหม่ (เพิ่มรายละเอียดของเรื่องนี้ได้ เช่น ของที่ถืออยู่ สีหน้า รอยเปื้อน แต่ห้ามเปลี่ยนทรงผม สีเสื้อ หรือสีผ้านุ่ง)
- ตัวละครที่ไม่มีตัวไหนในคลังใกล้เลยจริงๆ ให้ออกแบบเองได้ตามปกติ และไม่ต้องใส่ \`[CAST:...]\`
- ใช้ตัวในคลังซ้ำกันในคลิปเดียวไม่ได้ — ตัวละครสองตัวต้องเป็นสองรหัสที่ต่างกัน
ตัวละครที่มีในคลัง:
${list}`
}

/** อ่านรหัสคลังที่ ChatGPT เขียนไว้ใน Character Bible — เรียงตามที่โผล่ ไม่ซ้ำ */
export function parseCasting(text) {
  const out = []
  for (const m of String(text ?? '').matchAll(/\[?CAST:\s*([a-z][a-z0-9_]*)\s*\]?/gi)) {
    const member = castById(m[1].toLowerCase())
    if (member && !out.includes(member.id)) out.push(member.id)
  }
  return out
}

/**
 * กฎความเข้มข้น — stage: 'topics' | 'script' | 'image'
 * หมวดนิทาน/ดราม่า/ตลก = '' · ยังไม่รู้หมวด (คละ) = ใช้กับข้อที่เป็นผี/ไสยเท่านั้น
 */
export function scareRule(level, category, stage = 'script') {
  if (!scareApplies(category)) return ''
  const lv = resolveScare(level)
  const only = categoryOf(category) ? '' : ' (ใช้เฉพาะหมวดระทึกขวัญ)'
  return `**ความเข้มข้นของคลิปนี้: ${SCARE_LEVELS[lv].label}**${only}\n${SCARE_TEXT[lv][stage === 'image' ? 'image' : 'script']}\n${SCARE_LIMITS}`
}

/**
 * ลายเส้นของภาพ — Manga Autoมีลายเส้นเดียวคือ lemlabaht (มังงะญี่ปุ่นไทยแบบลงสี) ไม่มีตัวเลือกอื่น ไม่มีสุ่ม (spec 5.4)
 *   ที่มา: เล่มจริง 37 ภาพ (สำนักพิมพ์นครไทยยุค 2520 + รวมเล่มการ์ตูนผี) — ใช้เป็นแบบในเครื่องเท่านั้น ไม่ส่งไปกับแอป
 *   เส้น = แบบหน้าในของเล่มจริง: หมึกดำ ลงดำทึบที่ผมและเงา แรเงาเส้นขนาน หน้าคน/เสื้อผ้าเส้นปากกาบาง ผีเส้นแรเงาไขว้ถี่ ผมกระเซิง
 *   สี  = แบบปกเล่มจริง: สีไม้/สีน้ำสีสดทับเส้นหมึก เห็นรอยสีบนกระดาษขาวสะอาด (ไม่ใช่ไล่เฉดดิจิทัล ไม่ใช่สีเรียบอนิเมะ) · ห้ามเหลืองคลุมทั้งภาพ (VIVID_COLOR_RULE)
 *   ผู้ใช้ตัดสิน: ทุกภาพเป็นภาพสี · หนึ่งภาพ = หนึ่งฉากการ์ตูนเต็มเฟรม ไม่มีกรอบช่อง ไม่มีขอบกระดาษ · ภาพในเรื่องไม่มีตัวหนังสือ
 *   rule = ต่อท้ายคำสั่ง ChatGPT ขั้นภาพ (ผ่าน categoryRule) · flow = ต่อท้ายคำสั่ง Flow · body / bodyFlow = แบบตัวละคร (character.mjs)
 *   rule ใช้ร่วมกับกฎหมวด → ห้ามมีคำที่ชวนวาดช่องการ์ตูน (กรอบช่อง/panel) · flow สั่ง Flow ตรงๆ ว่าไม่มีกรอบช่อง
 *   ไม่เอ่ยคำว่า "ขาวดำ" ในคำบรรยายลายเส้น — บอกสิ่งที่อยากได้ (ลงสีทั้งภาพ) แทน
 * โปรไฟล์คลิปเก่า/ค่าตั้งเก่า (doodle / inkwash / random / chinese / watercolor) อ่านเป็น lemlabaht — ดู RETIRED_ART_STYLES
 */
export const RETIRED_ART_STYLES = { lemlabaht:'manga-mono', doodle:'manga-mono', inkwash:'manga-mono' }
export const FULL_BLEED_RULE = PAGE_RULE
export const VIVID_COLOR_RULE = 'ลงสีโดยคงเส้นหมึกดำ ใช้สีเหมาะกับอารมณ์ฉาก'
export const VIVID_COLOR_RULE_EN = 'retain visible black ink and neutral whites'
export function artStyleOf(profile) { return ART_STYLES[artStyleId(profile?.artStyle)] }
export function categoryColorRule(categoryId, profile) {
  if (artStyleId(profile?.artStyle) === 'manga-mono') return 'ขาวดำเท่านั้น ใช้สกรีนโทนและเส้นแรเงา'
  return VIVID_COLOR_RULE
}
/** หมวดจากชื่อหมวด/รหัส ('ghost' | 'หมวด 1 · ผีไทย' | 'ผีไทย') — ไม่รู้จัก = null */
export function categoryOf(value) {
  const v = String(value ?? '').trim()
  if (!v || v === 'mix') return null
  if (RETIRED_GENRES[v]) return CATEGORIES.find((c) => c.id === RETIRED_GENRES[v]) ?? null
  return CATEGORIES.find((c) => c.id === v || c.name === v || v.includes(c.name.replace(/^หมวด \d+ · /, '')) || c.name.includes(v)) ?? null
}

/** หมวดของแต่ละหัวข้อ: ระบุหมวดเดียว → ทุกหัวข้อหมวดนั้น · 'mix'/ว่าง → คละครบทั้ง 5 หมวด */
export function pickGenres(genre = 'mix', count = 5) {
  const one = categoryOf(genre)
  if (one) return Array(count).fill(one.name)
  const picks = shuffle(GENRES)
  while (picks.length < count) picks.push(...shuffle(GENRES))
  return picks.slice(0, count)
}

/** genres = ชื่อหมวดของแต่ละข้อตามลำดับ (จาก pickGenres) */
function genreRule(genres) {
  const used = [...new Set(genres)].map(categoryOf)
  const detail = used.map((c) => `- ${c.name}: ${c.topics}`).join('\n')
  const one = used.length === 1 && genres.length > 1
  const head = one
    ? `**หมวดของคลิปชุดนี้: ${genres[0]}** — ทั้ง ${genres.length} หัวข้อต้องอยู่ในหมวดนี้ แต่ใช้ตัวหลัก พล็อต และมุมเล่าต่างกันทุกข้อ`
    : `**หัวข้อต้องคละหมวด** ใช้หมวดตามลำดับนี้ ข้อละหมวด:\n${genres.map((g, i) => `${i + 1}. ${g}`).join('\n')}`
  return `${head}
${detail}
คอลัมน์ Genre ใส่ชื่อหมวดตามข้างบนเป๊ะๆ
ใช้มุมเล่าต่างกันให้มากที่สุด ห้ามขึ้นต้นด้วย "ทำไม"/"Why" เกิน 1 ข้อ ชื่อเรื่องชวนขนลุกหรือชวนสงสัยแต่ไม่ clickbait เกินเนื้อหา และทำตามกฎ 9 (เรื่องแต่ง ลิขสิทธิ์ และความรุนแรง)`
}

/**
 * กฎเฉพาะหมวดของคลิปนี้ — ต่อท้าย prompt บทและ prompt ภาพ
 * profile = { category: 'ghost'|'saiyasat'|'folk'|'drama'|'comedy', scare, artStyle }
 * หมวดผี/ไสย ได้กฎความเข้มข้นของคลิปติดไปด้วย (ทั้งบทและภาพ)
 */
export function categoryRule(profile, stage = 'script') {
  const category = CATEGORIES.find(c => c.id === profile?.category)
  const genre = category ? 'หมวดของตอน: ' + category.name + ' · ' + category.topics : ''
  const intensity = category ? scareRule(profile?.scare, category.id, stage) : ''
  return stage === 'image'
    ? [genre, intensity, artStyleOf(profile).rule, categoryColorRule(category?.id, profile)].filter(Boolean).join('\n')
    : [genre, intensity].filter(Boolean).join('\n')
}

function lang(code) {
  const l = LANG[code]
  if (!l) throw new Error(`ไม่รองรับภาษา "${code}" — ใช้ได้แค่ th หรือ en`)
  return l
}

/** เติมบรรทัดว่างรอบกฎที่มีเนื้อหา · กฎว่าง = ไม่เติมอะไร */
const block = (text) => (text ? `\n${text}\n` : '')

export function topicsPrompt(blueprint, { titleLanguage = 'en', genre = 'mix', scare = 'medium' } = {}) {
  const title = lang(titleLanguage)
  const genres = pickGenres(genre)
  return `${blueprint}

═══════════════════════════════════════
ทำ STAGE 1 ตามเอกสารข้างบนเท่านั้น

แสดง 5 หัวข้อ viral ในตาราง markdown ตาม format ที่กำหนด (คอลัมน์ # | Video Title | Genre)
**ชื่อหัวข้อทั้ง 5 ต้องเป็น${title.name}เท่านั้น**
${genreRule(genres)}${block(scareRule(scare, genre, 'topics'))}
${STORY_TITLE_RULE}
ห้ามมีคำนำ ห้ามมีคำอธิบาย ห้ามมีอะไรปิดท้ายนอกจากตาราง
ตอบเป็นข้อความในแชตเท่านั้น อย่าสร้างไฟล์`
}

/**
 * มุมเล่า (ชื่อเรื่อง) — สุ่มให้หัวข้อละแบบ กันออกมาเป็นสูตรเดิมซ้ำทุกครั้ง
 * ห้ามใส่ชนิดผีหรือชื่อตัวละครในมุมเล่า — ใครอยู่ในเรื่องให้มาจากตัวหลักที่ระบบสุ่มให้แต่ละข้อ (TOPIC_SEEDS)
 * ไม่งั้นทุกชุดจะมีผีตัวเดิม (บทเรียนจากแอปต้นแบบ: มุมเล่าที่ฝังชื่อคนดังทำให้ได้คนเดิมทุกรอบ)
 */
export const ANGLES = ['คนที่มาถึงช้า','เดิมพันก่อนหมดเวลา','เบาะแสในฉากเปิด','คำขอที่ไม่คาดคิด','ความเข้าใจผิด','คำสัญญา','ของที่ถูกคืน','คู่แข่งเปลี่ยนแผน']
export const STORY_TITLE_RULE = 'ชื่อมังงะจำง่าย เปิดปมตามแนวเรื่อง เก็บคำตอบไว้ในตอน เช่น «ตั๋วชื่อแม่» หรือ «แต้มสุดท้ายของริน»'

/** ชื่อหัวข้อแนวสอน/ฮาวทู — คำว่า "สอน" ในเนื้อเรื่อง ("ครูสอนคาถา") ไม่นับ */
const LESSON_TITLE = /สอน(อะไร|คุณ|เรา|ให้)|ข้อคิด|บทเรียน|^วิธี|วิธี\S{0,30}แบบ|เคล็ดลับ|ใช้กับชีวิต|ใช้ได้จริง|ชีวิตจริง|คนยุคนี้|\bhow to\b|\blessons?\b/i
export const lessonTitle = (title) => LESSON_TITLE.test(String(title ?? ''))
/** หัวข้อเล่าเรื่องเท่านั้น — ทุกข้อเป็นแนวสอน = คืนทั้งหมด (ไม่ให้งานผลิตค้าง) */
export function storyTitlesFirst(topics = []) {
  const story = topics.filter((t) => !lessonTitle(t.title))
  return story.length ? story : topics
}
const pickAngles = (n) => [...ANGLES].sort(() => Math.random() - 0.5).slice(0, n)

/**
 * ตัวหลัก + ปมเรื่องของแต่ละหมวด — ระบบสุ่มให้หัวข้อละคู่ตามหมวดของข้อนั้น ไม่ปล่อยให้ ChatGPT เลือกเอง
 * (ปล่อยเลือกเอง หัวข้อจะวนอยู่ที่ผีดังไม่กี่ตัว เช่น กระสือกับนางนาก)
 *   subjects = ชนิดผีหรือตัวละครหลัก · cores = สิ่งที่ตัวละครทำผิด/ต้นเหตุของเรื่อง (ผลกรรมหรือมุกปิดมาจากตรงนี้)
 * ตัวตัดสินเรื่องซ้ำ (dedupe.js) ก็ดูจาก หมวด + ตัวหลัก + พล็อตหลัก ชุดเดียวกันนี้
 */
const ALL_SUBJECTS = [...new Set(Object.values(TOPIC_SEEDS).flatMap((s) => s.subjects))]
const ALL_CORES = [...new Set(Object.values(TOPIC_SEEDS).flatMap((s) => s.cores))]

/** คำสั่งตัวหลัก + ปมเรื่องของแต่ละข้อ (ข้อตามลำดับเดียวกับหมวด) */
function themeRule(themes) {
  if (!themes?.length) return ''
  return `**ตัวหลักและปมเรื่องของแต่ละข้อ (ระบบกำหนด ห้ามเปลี่ยน):**
${themes.map((t, i) => `${i + 1}. ${t.genre ? `${t.genre} · ` : ''}ตัวหลัก: ${t.subject} · ปมเรื่อง: ${t.core}${t.angle ? ` · มุม: ${GHOST_ANGLE_LABELS[t.angle]}` : ''}`).join('\n')}
- ตัวหลัก = ตัวละครหลักของตอน · ปมเรื่อง = เหตุที่ตัวละครต้องลงมือ — แต่งเรื่องใหม่ให้สองอย่างนี้มาเจอกัน ให้ผลลัพธ์มาจากสิ่งที่ตัวละครทำ
- ชื่อเรื่องควรมีตัวหลักหรือสถานที่ของเรื่อง · ไม่ต้องใส่ปมเรื่องลงในชื่อตรงๆ`
}

/** ข้อความที่พูดถึงรายการไหน — เทียบคำยาวก่อน ("ผีบ้านร้าง" ก่อน "ผี…" ที่สั้นกว่า) */
const findIn = (list, text) => {
  const t = String(text ?? '')
  return [...list].sort((a, b) => b.length - a.length).find((x) => t.includes(x)) ?? null
}

/** ตัวหลักของชื่อเรื่อง (ชนิดผีหรือตัวละครในรายการ) — ไม่ตรงตัวไหน = null */
export const subjectOf = (title) => findIn(ALL_SUBJECTS, title)

/** คอลัมน์ Theme ("ตัวหลัก / ปมเรื่อง") → { subject, core } ตามชื่อในรายการ */
export function parseTheme(text) {
  return { subject: findIn(ALL_SUBJECTS, text), core: findIn(ALL_CORES, text) }
}

/** หยิบ 1 อย่างจาก all — ไม่ซ้ำกับที่ใช้ไปแล้วในชุด และเลี่ยงของคลิปล่าสุด (เหลือไม่พอ → ใช้ของที่ใช้นานที่สุดก่อน) */
function takeOne(all, used, recent) {
  const fresh = shuffle(all.filter((x) => !used.has(x) && !recent.includes(x)))
  const stale = [...recent].reverse().filter((x) => all.includes(x) && !used.has(x))
  const pick = fresh[0] ?? stale[0] ?? shuffle(all)[0]
  used.add(pick)
  return pick
}

/**
 * สุ่มตัวหลัก + ปมเรื่องให้หัวข้อละคู่ ตามหมวดของข้อนั้น — genres = ชื่อหมวดตามลำดับข้อ (จาก pickGenres) หรือจำนวนข้อ (คละหมวด)
 * recent = [{ subject, core }] ของคลิปล่าสุด (ใหม่สุดก่อน) · หัวข้อผีในชุดเดียวกันได้มุมต่างกัน (folk/karma/modern)
 */
export function pickThemes(genres = 5, recent = []) {
  const list = typeof genres === 'number' ? pickGenres('mix', genres) : genres
  const recentSubjects = recent.map((r) => r?.subject).filter(Boolean)
  const recentCores = recent.map((r) => r?.core).filter(Boolean)
  const usedSubjects = new Set()
  const usedCores = new Set()
  return list.map((genre) => {
    const c = categoryOf(genre) ?? CATEGORIES[0]
    const seeds = TOPIC_SEEDS[c.id]
    return {
      genre: c.name,
      subject: takeOne(seeds.subjects, usedSubjects, recentSubjects),
      core: takeOne(seeds.cores, usedCores, recentCores),
    }
  })
}

/**
 * STAGE 1 แบบมีคะแนน — ให้ ChatGPT ให้คะแนนแต่ละหัวข้อ เพื่อเลือกเองหรือให้ระบบเลือกอันที่ดีที่สุด
 * avoid = ชื่อเรื่องที่ทำไปแล้ว · seen = ชื่อที่เคยเสนอแล้ว · themes มาจาก pickThemes (มีหมวดของแต่ละข้อติดมา)
 */
export function scoredTopicsPrompt(blueprint, { titleLanguage = 'th', minutes = 1, avoid = [], seen = [], genre = 'mix', themes = pickThemes(pickGenres(genre)), scare = 'medium', insights = '' } = {}) {
  const title = lang(titleLanguage)
  const genres = themes?.length && themes.every((t) => t.genre) ? themes.map((t) => t.genre) : pickGenres(genre)
  return `${blueprint}

═══════════════════════════════════════
ทำ STAGE 1 ตามเอกสารข้างบน แต่ใช้ตารางด้านล่างแทนตารางเดิม เพื่อให้คะแนนแต่ละหัวข้อ

เสนอ 5 หัวข้อ viral ที่ทำเป็นคลิปมังงะญี่ปุ่น เล่าจบในคลิปเดียว ยาวประมาณ ${minutes} นาทีได้ดี
**ชื่อหัวข้อทั้ง 5 ต้องเป็น${title.name}เท่านั้น**
${genreRule(genres)}${block(scareRule(scare, genre, 'topics'))}
${STORY_TITLE_RULE}
ใช้มุมเล่าข้อละแบบ (ห้ามซ้ำกัน): ${pickAngles(5).map((a, i) => `${i + 1}) ${a}`).join(' · ')}
${themeRule(themes)}
${avoid.length ? `\nห้ามซ้ำหรือคล้ายกับหัวข้อที่ทำคลิปไปแล้ว:\n${avoid.map((t) => `- ${t}`).join('\n')}\n` : ''}${seen.length ? `\nหัวข้อเหล่านี้เคยเสนอไปแล้ว — ห้ามเสนอซ้ำ และห้ามใช้ตัวเอกกับปมเดิมที่แค่เปลี่ยนถ้อยคำ ให้หาเรื่องใหม่ที่ยังไม่อยู่ในรายการ:\n${seen.slice(0, 80).map((t) => `- ${t}`).join('\n')}\n` : ''}
${insightsRule(insights, 'topics')}ให้คะแนนแต่ละหัวข้อ 1–10 อย่างตรงไปตรงมา (ห้ามให้ทุกข้อเท่ากัน):
- Hook = เห็นชื่อแล้วอยากกดดูทันทีแค่ไหน (ขนลุก สงสัยว่าเกิดอะไรขึ้น ภาพที่เห็นชัด ข้อห้ามที่อยากรู้ว่าใครฝ่า)
- Search = คนสนใจเรื่องนี้ได้ต่อเนื่องแค่ไหน (แนวเรื่องที่ผู้ชมมังงะสนใจ)
- Visual = เล่าด้วยภาพมังงะญี่ปุ่นเปลี่ยนทุก 2–3 วินาทีได้สนุกแค่ไหน (มุมกล้อง สีหน้า การจัดช่อง และจังหวะเฉลย)
- Score = คะแนนรวม 0–100 (ไม่ใช่แค่บวกกัน ให้ชั่งน้ำหนักว่าจะทำยอดวิวได้จริงแค่ไหน)
- Genre = ชื่อหมวดที่กำหนดให้ข้อนั้นเป๊ะๆ
- Theme = ตัวหลัก / ปมเรื่อง ที่กำหนดให้ข้อนั้น เขียนตามชื่อในรายการข้างบนเป๊ะๆ
- Why = เหตุผลสั้นๆ 1 ประโยคเป็นภาษาไทย

ตอบเป็นตาราง markdown ตารางเดียว คอลัมน์ตามนี้เป๊ะๆ เรียงจากคะแนนรวมมากไปน้อย:
| # | Video Title | Genre | Theme | Hook | Search | Visual | Score | Why |
|---|---|---|---|---|---|---|---|---|

ห้ามมีคำนำหรือคำอธิบายนอกตาราง ตอบเป็นข้อความในแชตเท่านั้น อย่าสร้างไฟล์`
}

/** หัวตาราง → ตำแหน่งคอลัมน์ { title, genre, theme, hook, search, visual, score, why } (ไม่มีคอลัมน์ไหน = ไม่มี key) */
function headerColumns(cells) {
  const tests = [
    ['hook', /hook|ดึงดูด/i],
    ['search', /search|ค้นหา|คนสนใจ/i],
    ['visual', /visual|เล่าด้วยภาพ/i],
    ['why', /why|เหตุผล|reason/i],
    ['theme', /theme|ธีม|ตัวหลัก|ปมเรื่อง/i],
    ['genre', /genre|แนว|หมวด/i],
    ['score', /score|คะแนน|viral/i],
    ['title', /title|ชื่อ|หัวข้อ/i],
  ]
  const map = {}
  cells.forEach((cell, i) => {
    const hit = tests.find(([key, re]) => map[key] == null && re.test(cell))
    if (hit) map[hit[0]] = i
  })
  return map
}

/** ตารางหัวข้อที่มีคะแนน → [{ n, title, genre, hook, search, visual, score, why }] เรียงคะแนนมากไปน้อย */
export function parseScoredTopics(text) {
  const rows = []
  const num = (v) => {
    const n = Number(String(v ?? '').match(/\d+(?:\.\d+)?/)?.[0])
    return Number.isFinite(n) ? n : null
  }
  // คอลัมน์ตามหัวตาราง — ChatGPT บางรอบตัดตารางเหลือ "# | Video Title | Genre | คะแนน Viral" (พ.ย. 2026)
  // ถ้าอ่านตามตำแหน่งอย่างเดียว แถวสั้นกว่า 6 ช่องถูกทิ้งหมด → แผนกคิดหัวข้อล้ม 3 รอบติด
  let header = null
  for (const line of String(text).split(/\r?\n/)) {
    // ChatGPT แสดงตารางเป็น <table> → innerText คั่นด้วย tab · ข้อความดิบคั่นด้วย |
    const cells = line.includes('|') ? line.split('|').map((c) => c.trim()).filter((c, i, a) => !(c === '' && (i === 0 || i === a.length - 1))) : line.split('\t').map((c) => c.trim())
    if (!/^\d+$/.test(cells[0] ?? '')) {
      if (cells.length >= 3 && cells.some((c) => /title|ชื่อ|หัวข้อ/i.test(c))) header = headerColumns(cells)
      continue
    }
    if (header && header.title != null && cells.length < 6) {
      const at = (key) => (header[key] != null ? cells[header[key]] ?? '' : '')
      const title = at('title').replace(/^\*\*|\*\*$/g, '').trim()
      if (!title) continue
      const h = num(at('hook'))
      const s = num(at('search'))
      const v = num(at('visual'))
      let total = num(at('score'))
      if (total != null && total <= 10 && /\/\s*10\b/.test(at('score'))) total *= 10
      if (total == null && h != null && s != null && v != null) total = Math.round(((h + s + v) / 30) * 100)
      // ไม่มีคอลัมน์ Theme → ดูตัวหลักจากชื่อเรื่อง (ปมเรื่องเดาจากชื่อไม่แม่น เว้นไว้)
      const themeText = at('theme')
      const theme = themeText ? parseTheme(themeText) : { subject: subjectOf(title), core: null }
      rows.push({ n: Number(cells[0]), title, genre: at('genre'), ...(theme.subject || theme.core ? { theme } : {}), hook: h, search: s, visual: v, score: total ?? 0, why: at('why') })
      continue
    }
    if (cells.length < 6) continue
    // คอลัมน์ Genre อยู่หลังชื่อ — คำตอบรุ่นเก่าไม่มี (คอลัมน์ที่ 3 เป็นตัวเลข)
    // ห้ามใช้ num() ตัดสิน — ชื่อหมวด "หมวด 1 · ..." มีตัวเลข เคยถูกนับเป็นคะแนน Hook ทั้งคอลัมน์เลื่อน (หมวดหาย คะแนนผิด)
    const isNumber = (v) => /^\s*\d+(?:\.\d+)?\s*(?:\/\s*\d+)?\s*$/.test(v ?? '')
    const genre = cells.length >= 7 && !isNumber(cells[2]) ? cells.splice(2, 1)[0] : ''
    // คอลัมน์ Theme (ตัวหลัก / ปมเรื่อง) อยู่หลัง Genre — คำตอบรุ่นก่อนไม่มี
    const themeText = genre && cells.length >= 7 && !isNumber(cells[2]) ? cells.splice(2, 1)[0] : ''
    const [n, title, hook, search, visual, score, ...why] = cells
    if (!title || /^video title$/i.test(title)) continue
    const h = num(hook)
    const s = num(search)
    const v = num(visual)
    let total = num(score)
    if (total == null && h != null && s != null && v != null) total = Math.round(((h + s + v) / 30) * 100)
    const theme = themeText ? parseTheme(themeText) : null
    rows.push({ n: Number(n), title: title.replace(/^\*\*|\*\*$/g, '').trim(), genre, ...(theme ? { theme } : {}), hook: h, search: s, visual: v, score: total ?? 0, why: why.join(' ').trim() })
  }
  return rows.sort((a, b) => b.score - a.score)
}

/**
 * ความยาวบทที่บอก ChatGPT — ภาษาไทยบอกเป็น "ตัวอักษร" ไม่ใช่ "คำ"
 * ไทยไม่เว้นวรรคระหว่างคำ ChatGPT นับคำไทยไม่ได้ (สั่ง 150 คำได้บท 1.4 นาที) แต่นับตัวอักษรได้ใกล้กว่ามาก
 * ตัวเลขเดียวกับ estimateMinutes: 5.4 ตัว/คำ × คำ/นาที (~13.5 ตัว/วินาที ตามเสียงพากย์จริง)
 */
export const THAI_CHARS_PER_WORD = 5.4
/**
 * จังหวะการพูดของคลิป
 *   normal — เล่าเรื่องปกติ ~13.5 ตัวอักษรไทย/วินาที (วัดจากเสียงพากย์จริง)
 *   calm   — เล่าช้า ทุ้ม เว้นจังหวะแบบนักเล่าเรื่องผียามดึก ~7.7 ตัว/วินาที (รวมช่วงหยุด)
 *            เสียงช้าลง (speed) + เว้นระหว่างบรรทัดนานขึ้น — 2_tts.mjs ใช้ค่าเหล่านี้เอง
 */
export const PACE = {
  normal: { charsPerSec: 13.5 },
  calm: {
    // 7.7 ตัว/วิ รวมช่วงเว้น — วัดจากบทจริง 388 ตัวอักษร = 50.4 วิ (ElevenLabs v4 Turbo + tag)
    charsPerSec: 7.7, speed: 0.85, segmentGapMs: 500, paragraphGapMs: 900,
    // ElevenLabs: เสียงเรียบ ทุ้ม ช้า — v4 Turbo + tag กำกับน้ำเสียง (v4 ธรรมดาไม่สนใจ stability)
    // วัดจริง ต.ค. 2026: ความต่างของระดับเสียงลดจาก 4.8 → 3.3 semitone · เสียงทุ้มลง 115 → 96 Hz · ~8.3 ตัวอักษร/วิ ขณะพูด
    eleven: { model: 'eleven_v4_turbo', tag: '[deep male voice, slow and eerie, steady ghost storyteller]', settings: { stability: 0.9, style: 0 } },
    // engine อื่น — ทำให้เรียบ สงบ ทุ้มเท่าที่แต่ละตัวปรับได้
    gemini: { emotion: 'storyteller' }, // คำสั่งน้ำเสียงผู้ชายทุ้ม ช้า ชวนขนลุก แบบนักเล่าเรื่องผียามดึก (EMOTION_STYLE.storyteller ใน cloud_tts.mjs)
    edge: { rate: '-10%', pitch: '-8Hz' }, // ผู้ชายเสียงทุ้ม ช้า ชวนขนลุก (spec 5.6) — ช้าลง 10% ทุ้มลง 8Hz
    local: { emotion: 'calm' }, // เสียงของเรา / VoxCPM: ใช้คลิปต้นแบบอารมณ์สงบ + speed
    chatterbox: { exaggeration: 0.3, cfgWeight: 0.3 }, // ลดการใส่อารมณ์ (เรียบ) + พูดช้าลง
  },
}
// ทุกหมวดใช้เสียงเรียบ ช้า โทนเดียวกันทั้งช่อง
export const paceOf = () => 'normal'
const paceFactor = (pace) => (PACE[pace] ?? PACE.normal).charsPerSec / PACE.normal.charsPerSec

export function lengthTarget(language, targetMinutes, wordsPerMinute = 150, pace = 'normal') {
  const words = Math.round(targetMinutes * wordsPerMinute * paceFactor(pace))
  if (language !== 'th') return `ความยาวเป้าหมาย ${targetMinutes} นาที ≈ ${words} words (ไม่เกิน ${Math.round(words * 1.15)} words)`
  const chars = Math.round(words * THAI_CHARS_PER_WORD)
  const perLine = pace === 'calm' ? 22 : 28
  return `ความยาวเป้าหมาย ${targetMinutes} นาที ≈ ${chars} ตัวอักษรไทย (นับเฉพาะตัวอักษร ไม่นับเว้นวรรคและ ...) · ห้ามเกิน ${Math.round(chars * 1.15)} ตัวอักษร
ประมาณ ${Math.max(6, Math.round(chars / perLine))} บรรทัด บรรทัดละ ~${perLine} ตัวอักษร — เสียงพากย์อ่าน${pace === 'calm' ? 'ช้าและเว้นจังหวะ ~8 ตัวอักษรต่อวินาที' : 'ได้ ~13 ตัวอักษรต่อวินาที'} เขียนเกินคลิปจะยาวเกินเวลา
จำนวนบรรทัดนี้ **ไม่ใช่** จำนวนเหตุการณ์ — ${targetMinutes} นาทีมีเหตุการณ์ได้แค่ ${Math.max(6, Math.round(targetMinutes * 7))}–${Math.max(8, Math.round(targetMinutes * 8))} เหตุการณ์ หนึ่งเหตุการณ์กิน 2–4 บรรทัด (ดูหัวข้อ "หนึ่งเหตุการณ์กินหลายบรรทัด")`
}

/** บทยาว/สั้นผิดเป้า → สั่งปรับต่อในแชตเดิม (สั้น เร็ว ไม่ต้องส่ง Blueprint ทั้งก้อนซ้ำ) */
export function reviseLengthPrompt(language, { minutes, target, wordsPerMinute = 150, chars, pace = 'normal', script = '' }) {
  const shorter = minutes > target
  const words = target * wordsPerMinute * paceFactor(pace)
  const goal = language === 'th' ? `${Math.round(words * THAI_CHARS_PER_WORD)} ตัวอักษรไทย` : `${Math.round(words)} words`
  const now = language !== 'en' && chars ? ` (${chars} ตัวอักษร)` : ''
  return `บทนี้ยาวประมาณ ${minutes.toFixed(1)} นาที${now} แต่เป้าคือ ${target} นาที — ${shorter ? 'ตัดให้สั้นลง' : 'เพิ่มเนื้อหาให้ยาวขึ้น'} เหลือประมาณ ${goal}
${shorter ? 'เก็บประโยคเปิด ปมของเรื่อง ฉากเด็ด จุดพลิก และประโยคปิดไว้ ตัดบรรทัดบรรยากาศ ส่วนที่ซ้ำ หรือส่วนที่ไม่ดันเรื่องไปข้างหน้าออก' : 'เพิ่มอุปสรรคอีกขั้น เหตุประหลาดหรือรายละเอียดที่เห็นภาพ และบทสนทนาสั้นๆ ของตัวละคร — ห้ามยืดด้วยบรรยากาศล้วน คำสอน หรือการโยงชีวิตคนยุคนี้ · เรื่องยังต้องจบในคลิปเดียว'}
ตอบเป็น narration ฉบับใหม่ทั้งหมดอย่างเดียว รูปแบบเดิม (1 บรรทัด = 1 ช่วงลมหายใจ) ไม่มีคำนำหรือคำปิดท้าย
ห้ามใส่หัวข้อ (เช่น "บทพากย์ ${target} นาที — …") และห้ามบอกว่าแก้อะไรไป (เช่น "ตัดให้กระชับแล้ว", "ครบ ${target} นาที") — ทุกบรรทัดที่ตอบจะถูกอ่านออกเสียงในคลิป${script ? `

=== บทเดิม ===
${String(script).trim()}` : ''}`
}

/**
 * พ.ย. 2026 ผู้ใช้: บทเกือบทุกคลิปขึ้นต้น "คุณเคย…ไหม" (23 จาก 37 คลิป) — เชย น่าเบื่อ ให้เข้าเรื่องเลย
 * กฎเดียวกันนี้อยู่ใน Blueprint (VDO Concept.txt) และ prompt ข้อความโพสต์ (pipeline/lib/post.mjs) ด้วย
 */
export const NO_HAVE_YOU_EVER = 'บรรทัดแรกเข้าเรื่องทันที (เหตุการณ์หรือภาพที่กำลังเกิดขึ้น) · ห้ามขึ้นต้นด้วยคำถามชวนนึก "คุณเคย…ไหม/มั้ย" หรือ "เคยไหม…" และห้ามใช้รูปประโยคนี้ตลอดทั้งบท (ภาษาอังกฤษก็ห้ามแบบเดียวกัน เช่น "Have you ever…")'

/**
 * บทขึ้นต้นด้วย "คุณเคย…ไหม" — autopilot ใช้สั่งเขียนใหม่
 * ดู 2 บรรทัดแรก (เผื่อมีบรรทัดหัวเรื่องนำ) · คำถามมักยาวข้ามบรรทัด ("คุณเคยโกรธใครบางคน... / จนหัวใจเต้นแรงไหม")
 * จึงหา ไหม/มั้ย ในบรรทัดนั้นกับอีก 2 บรรทัดถัดไป
 */
export function opensWithHaveYouEver(script) {
  const lines = String(script ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines.slice(0, 2).some((l, i) =>
    (/^(?:คุณ)?เคย/.test(l) && /ไหม|มั้ย|หรือเปล่า|รึเปล่า/.test(lines.slice(i, i + 3).join(' '))) || /^have you ever\b/i.test(l))
}

/**
 * หัวใจของบท — บทเรื่องผีที่ไม่มีปม ไม่มีเดิมพัน ตัวเอกเป็น "คุณ" หรือผีโผล่มาเฉยๆ ไม่มีเหตุ คือคลิปที่คนเลื่อนผ่าน
 * (บทเรียนจากแอปต้นแบบ: บทสาระน้อย สำเร็จง่ายในบรรทัดเดียว และปิดด้วย "บางครั้ง…" ลอยๆ) · ใช้กับทุกหมวดและทุกภาษา
 */
export const STORY_CRAFT = 'เปิดด้วยเหตุการณ์ทันที ตัวเอกชื่อ 1–2 พยางค์ เป้าหมายชัด อุปสรรคอย่างน้อยสองขั้น ตัดสินใจและเห็นผลในคลิปเดียว'
export const STORY_PACE = 'ทุกบรรทัดเพิ่มเบาะแส การตัดสินใจ หรือผลลัพธ์ บทสนทนาสั้นเป็นธรรมชาติ ลดการเล่าซ้ำและช่วงเงียบ'
export const STORY_MECHANIC = 'ถ้ามีกฎแฟนตาซีให้สาธิตก่อนนำมาใช้แก้ปัญหา ใช้เฉพาะเมื่อเหมาะกับแนว'
export const STOCK_PHRASES = ['ตาโปน', 'ฟันแหลม', 'ผมกระเซิง', 'เสียงแหบ', 'พุ่งประชิด', 'โผล่ประชิด', 'ทันใดนั้น']
/** สำนวนสำเร็จรูปที่พบในบท — autopilot ใช้สั่งเขียนใหม่ (เหมือน lacksReveal) */
export function stockPhrases(script) {
  const text = String(script ?? '')
  return STOCK_PHRASES.filter((w) => text.includes(w))
}
export const FRESH_WORDING_RULE = `**ห้ามใช้ชุดคำบรรยายผีแบบสำเร็จรูป** — ห้ามคำพวกนี้: ${STOCK_PHRASES.map((w) => `"${w}"`).join(' · ')}
- บรรยายผีด้วยสิ่งที่ผีตัวนี้มีคนเดียว (ส่วนที่ผิดธรรมชาติ · แสงหรือสีประจำตัว · ของที่ติดตัวมา · เสียงเฉพาะตัว) ไม่ใช่ชุดคำกลางๆ ที่ใช้กับผีตัวไหนก็ได้
- **ฉากเผชิญหน้าผีแบบประชิดหน้ามีได้ครั้งเดียวต่อเรื่อง** — ครั้งที่สองต้องเปลี่ยนเงื่อนไข (ผีทำอย่างอื่น ตัวเอกรู้อะไรเพิ่ม เดิมพันสูงขึ้น) ไม่ใช่ตกใจซ้ำแบบเดิม`

/**
 * เฉลยและปิดเรื่องให้คนดูเข้าใจ — ผู้ใช้ (23 พ.ย. 2026): "เนื้อเรื่องออกมาไม่เข้าใจ คือตัดจบแบบงงๆ"
 * กฎ "พล็อตเดายาก" (STORY_CRAFT) ทำให้บทซ่อนคำเฉลยไว้แล้วตัดจบทันที คนดูไม่รู้ว่าผีคือใคร มาทำไม
 * คลิปที่ล้ม (ผีกองกอย): ผีร้อง "ดูใต้ขอนไม้!" → เจอขวานของพ่อ → ดินถล่ม → จบ — ไม่มีบรรทัดไหนบอกว่าผีคือใคร
 * เดายากต้องมา "ก่อน" เฉลย ไม่ใช่มา "แทน" เฉลย · ใช้กับทุกหมวดและทุกภาษา
 */
export const STORY_REVEAL = 'เฉลยข้อมูลที่จำเป็นต่อความเข้าใจให้ครบ เห็นชัดว่าการตัดสินใจของตัวละครเปลี่ยนอะไร'
export const STORY_EXAMPLES = 'ตัวอย่างจังหวะกีฬา: ตัวสำรองลงตอนทีมตาม อ่านช่องว่าง คู่แข่งปรับแผน ตัวเอกช่วยรับลูกให้เพื่อนปิดเกม เห็นผลการแข่งขัน'
const GENERIC_TAIL = /^(?:บางครั้ง|บางที|สุดท้ายแล้ว|แท้จริงแล้ว|และบางครั้ง|sometimes\b|in the end\b)/i
export function endsGeneric(script) {
  const lines = String(script ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines.slice(-3).some((l) => GENERIC_TAIL.test(l))
}

/**
 * เล่าโดยให้ "คุณ" เป็นตัวละคร ("คุณเดินเข้าบ้านร้าง… คุณได้ยินเสียง") — autopilot ใช้สั่งเขียนใหม่
 * ไม่นับ 3 บรรทัดท้าย (ประโยคชวนคุยถามคนดูได้) · ไม่นับคำที่มี "คุณ" เป็นส่วนหนึ่ง (คุณธรรม บุญคุณ คุณไสย)
 */
const YOU_TH = /(?<!บุญ|พระ)คุณ(?!ธรรม|ค่า|ภาพ|สมบัติ|ประโยชน์|งาม|ความดี|ูปการ|วุฒิ|ไสย|ยาย|ตา|ป้า|ลุง|นาย|หญิง)/
export function tellsAsYou(script) {
  const lines = String(script ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, -3)
  return lines.filter((l) => YOU_TH.test(l) || /^you\b/i.test(l)).length >= 4
}

/**
 * ตอนจบของบท — แบบมังงะญี่ปุ่น: เรื่องจบในคลิปเสมอ แล้วปิดด้วยประโยคสอนใจ 1 ประโยค
 * (หมวดตลกปิดด้วยมุก) · ห้ามจบค้าง "ติดตามตอนต่อไป" (สเปก: เรื่องค้างถือว่าล้มเหลวแม้ระบบทำงานได้)
 * ใช้กับทุกหมวดและทุกภาษา
 */
export const STORY_ENDING = 'ปิดด้วยภาพ การกระทำ หรือบทพูดที่รับกับช่วงเปิด ผลลัพธ์ของปัญหาหลักต้องเกิดในคลิป'
const LECTURE_LINE = /ข้อคิด|บทเรียน|สอนเรา|สอนให้(เรา|รู้|คุณ|เห็น)|สอนคุณ|เรื่องนี้(บอก|สอน)|นำไปใช้|เอาไปใช้|ในชีวิตจริง|ในชีวิตของ(เรา|คุณ)|ชีวิตคนยุคนี้|ยุคนี้เรา|จำไว้ว่า|\blessons?\b|teaches us|the moral|in our (own )?lives/i
export function endsWithLecture(script) {
  const lines = String(script ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines.slice(-4).filter((l) => LECTURE_LINE.test(l)).length >= 2
}

/** บทที่จบค้าง ("ติดตามตอนต่อไป") ใน 3 บรรทัดท้าย — autopilot ใช้สั่งเขียนใหม่ */
const CLIFFHANGER = /ติดตาม(ตอน|ภาค)|ตอนต่อไป|ภาคต่อ|ตอนหน้า|คราวหน้าจะเล่า|to be continued|next episode|part 2/i
export function endsCliffhanger(script) {
  const lines = String(script ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines.slice(-3).some((l) => CLIFFHANGER.test(l))
}

/**
 * บทที่เฉลยไม่เป็นคำพูด — ช่วงท้ายไม่มีบรรทัดไหนบอกตรงๆ ว่าใครคือต้นเหตุ มาทำไม หรือเบาะแสหมายถึงอะไร
 * ผู้ใช้ (23 พ.ย. 2026): "เนื้อเรื่องออกมาไม่เข้าใจ คือตัดจบแบบงงๆ" — คลิปผีกองกอยเฉลยด้วยภาพกับคำสั่งของผี
 * ("ดูใต้ขอนไม้!") ไม่มีบรรทัดอธิบายเลย ดูจบแล้วไม่รู้ว่าผีคือใคร มาทำไม · autopilot ใช้สั่งเขียนใหม่
 * เป็นการเดาจากคำ: บทที่เฉลยอยู่แล้วแต่ไม่ใช้คำพวกนี้ก็อาจโดนด้วย — เอียงไปทางขอให้เฉลยชัดขึ้น
 * ดีกว่าปล่อยบทที่ดูจบแล้วงงออกเป็นคลิป (รอบสุดท้ายยอมรับ ไม่ให้งานผลิตค้าง)
 */
const REVEAL_WORD = /ที่จริง|ความจริง|แท้จริง|จริงๆ|เพราะ|ก็คือ|นั่นคือ|นั่นเอง|กลายเป็นว่า|รู้ว่า|เป็นของ|(?:ไม่ใช่|ไม่ได้)[^\n]{0,40}(?:แต่|หรอก)|actually|the truth|turns out|because|it was (?:never|always)/i
export function lacksReveal(script) {
  const lines = String(script ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length < 6) return false // บทสั้นมาก (เศษบท/ทดสอบ) ไม่ตัดสิน
  const tail = lines.slice(-Math.max(4, Math.ceil(lines.length * 0.4)))
  return !tail.some((l) => REVEAL_WORD.test(l))
}

/** theme = { subject, core } ที่ระบบกำหนดตอนคิดหัวข้อ — ให้บทยึดตัวหลักและปมเรื่องนี้ ไม่ไหลไปเป็นผีตัวเดิมทุกคลิป */
function scriptThemeRule(theme) {
  if (!theme?.subject && !theme?.core) return ''
  return `\n${theme.subject ? `ตัวหลักของคลิปนี้: ${theme.subject}` : ''}${theme.subject && theme.core ? ' · ' : ''}${theme.core ? `ปมเรื่องของคลิปนี้: ${theme.core}` : ''}
- ใช้ตัวหลักและปมเรื่องนี้เป็นแกนของเรื่อง — ปมเรื่องเป็นต้นเหตุ ให้ผลลัพธ์มาจากสิ่งที่ตัวละครทำ · ห้ามเปลี่ยนเป็นผีหรือตัวละครหลักตัวอื่น\n`
}

/**
 * สินค้าที่ขอให้โผล่ในเรื่อง (ตัวทดลอง) — ผู้ใช้วางลิ้ง Shopee ในแผงข้าง
 * ชื่อสินค้าอ่านจากตัวลิ้งเอง ไม่ยิงเน็ตไปหา Shopee (Shopee บล็อกการดึงข้อมูล และเปลี่ยนหน้าเว็บบ่อย)
 * รูปแบบลิ้งที่มีชื่ออยู่ใน URL: shopee.co.th/<ชื่อสินค้า>-i.<shopId>.<itemId>
 * ลิ้งย่อ (th.shp.ee/xxxx) และ shopee.co.th/product/<shopId>/<itemId> ไม่มีชื่อ → คืน name: null ให้ผู้ใช้พิมพ์เอง
 */
const PROMO_WORD = /^(ส่งฟรี|พร้อมส่ง|ของแท้|ราคาถูก|ถูกที่สุด|ลดราคา|โปรโมชั่น|โปรโมชัน|แถม|ฟรี|ใหม่|hot|sale|free|new|cod|ส่งไว|เก็บเงินปลายทาง|รับประกัน|มีประกัน|ขายดี|แท้|ด่วน|\d+(บาท|ฺbath|baht)?|[฿$]\d+|\d+%)$/i
/**
 * วลีโฆษณาที่ร้านยัดไว้หน้าชื่อสินค้าจริง — ตัดทั้งคำที่มีวลีพวกนี้อยู่ข้างใน
 * เจอจริง 23 พ.ย. 2026: "GFShop-มี2สีให้เลือกกันไปเลย-🎉-พร้อมส่งทุกบ้าน-🚚-รองเท้าผ้าใบ"
 * ชื่อสินค้าจริงอยู่ท้ายสุด ถ้าไม่ตัดของพวกนี้ออก ชื่อที่ได้จะเป็นคำโฆษณาล้วนแล้วชื่อจริงโดนตัดทิ้ง
 */
const PROMO_PHRASE = /ให้เลือก|กันไปเลย|พร้อมส่ง|ส่งทุก|ส่งเร็ว|ราคาส่ง|แถมฟรี|ลดราคา|ลดหนัก|ขายดี|โปรโม|ถูกมาก|คุ้มมาก|จัดส่ง|เก็บปลายทาง|ทักแชท|สินค้าพร้อม/
/** อีโมจิและสัญลักษณ์ตกแต่งที่ร้านใส่คั่น — ไม่ใช่ส่วนหนึ่งของชื่อสินค้า */
const DECOR = /[\p{Extended_Pictographic}☀-➿️‍]/gu
export function productFromUrl(url) {
  const raw = String(url ?? '').trim()
  if (!raw) return null
  let path
  try {
    const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`)
    if (!/(^|\.)shopee\.[a-z.]+$|(^|\.)shp\.ee$/i.test(u.hostname)) return null
    path = u.pathname
  } catch {
    return null
  }
  // ชื่อสินค้าอยู่หน้า "-i.<ตัวเลข>.<ตัวเลข>" — ลิ้งแบบอื่นไม่มีชื่อให้อ่าน · ส่วนนี้เป็น ASCII จึงหาจาก path ดิบได้
  const slug = path.replace(/^\/+/, '').match(/^(.+?)-i\.\d+\.\d+/)?.[1]
  if (!slug) return { url: raw, name: null }
  // decode ทีละคำ: ชื่อสินค้า Shopee มี % อยู่บ่อย ("ลด50%") ซึ่งไม่ใช่ลำดับ escape ที่ถูกต้อง
  // decode ทั้งก้อนจะพังทั้งชื่อ — ทีละคำแล้วคำที่พังยังเป็นคำโฆษณาที่จะถูกตัดทิ้งอยู่ดี
  let words = slug
    .split('-')
    .map((w) => {
      try {
        return decodeURIComponent(w).replace(DECOR, '').trim()
      } catch {
        return ''
      }
    })
    .filter((w) => w && !PROMO_WORD.test(w) && !PROMO_PHRASE.test(w) && !/^[.,|·•]+$/.test(w))
  // ชื่อร้านมักอยู่คำแรกและเป็นอักษรอังกฤษล้วน ("GFShop") — ตัดทิ้งเมื่อยังมีคำไทยเหลืออยู่
  if (words.length > 1 && /^[A-Za-z0-9._]+$/.test(words[0]) && words.slice(1).some((w) => /[฀-๿]/.test(w))) words = words.slice(1)
  const name = words
    .slice(0, 8)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 60)
    .trim()
  return { url: raw, name: name || null }
}

/**
 * ระดับความเด่นของสินค้าในภาพ — ผู้ใช้เลือกเองในแผงข้าง (23 พ.ย. 2026: "เลือกได้")
 * รอบแรกบังคับเป็น "ของใช้ในมือ" อย่างเดียว แล้วผู้ใช้บอกว่า "อยากให้สินค้าเด่นออกมาเลย"
 * ทุกระดับยังห้ามสินค้าเป็นของขลังหรือเป็นตัวเฉลยปม — เด่นได้ แต่ไม่กินเนื้อเรื่อง
 */
export const PROMINENCE = {
  prop: {
    label: 'ของใช้ในมือ',
    shots: '2–3 ช็อต',
    rule: 'ให้สินค้าอยู่ในมือหรือข้างตัวละครใน 2–3 ช็อต เห็นรูปทรงและสีชัดพอจำได้ แต่ห้ามเป็นจุดสนใจของช็อต และห้ามมีช็อตที่ถ่ายตัวสินค้าอย่างเดียว',
  },
  hero: {
    label: 'มีช็อตเด่น 1 ช็อต',
    shots: '2–3 ช็อต + ช็อตเด่น 1',
    rule: 'ให้สินค้าอยู่ในมือหรือข้างตัวละครใน 2–3 ช็อต และเพิ่มอีก 1 ช็อตที่สินค้าเป็นพระเอกของเฟรม — ตัวละครยกสินค้าขึ้นใช้งานจริงในฉากของเรื่อง (เช่น ยกไฟฉายขึ้นส่องทางในอุโมงค์รถไฟ) เห็นตัวสินค้าใหญ่ชัดเต็มตา · ยังเป็นฉากในเรื่อง ไม่ใช่ภาพสินค้าวางบนพื้นขาวแบบโฆษณา',
  },
  plot: {
    label: 'มีบทบาทในเรื่อง',
    shots: '4–6 ช็อต',
    rule: 'ให้สินค้าอยู่กับตัวละครตลอดเรื่อง 4–6 ช็อต และมีจังหวะหนึ่งที่สินค้าช่วยตัวละครได้จริงตามหน้าที่ปกติของมัน (เช่น ไฟฉายส่องป้ายทางออกในอุโมงค์) · สินค้ายังห้ามเป็นของขลังหรือของวิเศษ และห้ามเป็นตัวเฉลยปมของเรื่อง',
  },
}
export const DEFAULT_PROMINENCE = 'prop'
export const prominenceOf = (value) => (PROMINENCE[value] ? value : DEFAULT_PROMINENCE)

/**
 * กติกาวางสินค้าในเรื่อง — ผู้ใช้ (23 พ.ย. 2026): "ทำเนื้อเรื่องให้สินค้าเข้าไปอยู่ในเรื่อง
 * โดยไม่ต้องมีบทบาทจนเสียเนื้อเรื่อง" แล้วต่อมา "อยากให้สินค้าเด่นออกมาเลย และเหมือนด้วย"
 * ความเด่นปรับได้ตาม prominence · ทุกระดับห้ามสินค้าเป็นของขลังหรือเป็นตัวเฉลยปม
 */
export function productRule(product) {
  const name = product?.name?.trim()
  if (!name || product?.enabled === false) return ''
  const level = PROMINENCE[prominenceOf(product?.prominence)]
  const look = product?.description?.trim()
  return `**สินค้าที่ต้องโผล่ในเรื่อง (${level.label})**
สินค้า: ${name}${look ? `\nหน้าตาสินค้า: ${look}` : ''}
- ${level.rule}
- ใช้ตามหน้าที่ปกติของมันในฉากของเรื่อง (เช่น ไฟฉายที่นายสถานีใช้ตรวจทางเดินหลังปิดสถานี) — สินค้าต้องเข้ากับยุคสมัยและฐานะของตัวละคร
- **ห้ามให้สินค้าเป็นปมหรือตัวเฉลยของเรื่อง** — ห้ามเป็นของต้องห้าม ของขลัง ของวิเศษ ตัวเรียกผี หรือตัวไล่ผี · ลองลบสินค้าออกจากบท ถ้าปมกับคำเฉลยยังอยู่ครบถือว่าถูก
- เรียกชื่อสินค้าแบบชาวบ้านเรียกของใช้ ไม่เกิน 2 ครั้งทั้งบท — **ห้ามพูดยี่ห้อ รุ่น ราคา โปรโมชัน ห้ามชม ห้ามบอกสรรพคุณ ห้ามชวนซื้อ ห้ามบอกว่าหาซื้อได้ที่ไหน**
- ห้ามอยู่ในบรรทัดเปิดเรื่อง ในช่วงเฉลย ในประโยคปิดสอนใจ หรือในประโยคชวนคุยท้ายคลิป
- ถ้าสินค้าไม่เข้ากับเรื่องนี้จริงๆ ให้ใส่แค่ครั้งเดียวเป็นของติดตัวเฉยๆ — **ห้ามบิดเนื้อเรื่องหรือเปลี่ยนยุคสมัยเพื่อให้สินค้าเข้า**`
}

/**
 * ให้ ChatGPT เลือกรูปสินค้าที่ควรแนบให้ Flow แล้วบรรยายหน้าตาสินค้า
 * ผู้ใช้ (23 พ.ย. 2026): "ส่งให้ chatgpt เลือกว่าภาพไหนควรแนบและบรรยายด้วย
 * เพราะบางทีอาจติดคนถือสินค้าใน shopee ไป"
 * รูปจาก Shopee มักติดมือคนถือ ติดตัวหนังสือโปรโมชัน หรือเป็นภาพรวมหลายชิ้น — แนบไปตรงๆ Flow วาดติดมาด้วย
 */
export function productPickPrompt({ name = '', count = 0, language = 'th' } = {}) {
  return `ดูรูปสินค้าที่แนบมา ${count} รูป (เรียงลำดับที่ 1–${count} ตามลำดับที่แนบ)${name ? `\nสินค้านี้คือ: ${name}` : ''}

งานของคุณมี 2 อย่าง:

**1. เลือกรูปที่เหมาะจะใช้เป็นแบบให้ AI วาดการ์ตูนมากที่สุด 1 รูป**
เกณฑ์ เรียงตามความสำคัญ:
- เห็นตัวสินค้าชิ้นเดียวเต็มตา ไม่ถูกบัง
- **ไม่มีคนหรือมือคนถืออยู่ในรูป** (รูปแบบนี้จะทำให้ AI วาดมือคนแปลกๆ ติดมาในภาพ)
- ไม่มีตัวหนังสือ ป้ายราคา สติกเกอร์โปรโมชัน หรือกรอบตกแต่งทับอยู่
- ไม่ใช่ภาพรวมหลายชิ้น ไม่ใช่ภาพกล่อง ไม่ใช่ภาพอะไหล่แยกชิ้น
- เห็นสีและรูปทรงจริงชัด แสงไม่จ้าจนสีเพี้ยน
ถ้าไม่มีรูปไหนผ่านเกณฑ์เลย ให้เลือกรูปที่ใกล้เคียงที่สุดแล้วบอกในช่อง warning ว่าติดอะไรมา

**2. บรรยายหน้าตาสินค้าเป็น${language === 'en' ? 'ภาษาอังกฤษ' : 'ภาษาไทย'} 1–2 ประโยค**
บอกเฉพาะสิ่งที่ทำให้วาดออกมาแล้วเหมือน: รูปทรง · สีตัวสินค้าและสีชิ้นส่วน · ขนาดเทียบกับมือคน · วัสดุและพื้นผิว · ส่วนที่เป็นเอกลักษณ์ (สายสะพาย ด้ามจับ หลอดไฟ ปุ่ม)
ห้ามพูดยี่ห้อ รุ่น ราคา สรรพคุณ หรือคำโฆษณา — บรรยายแค่สิ่งที่ตาเห็น

ตอบเป็น JSON ก้อนเดียวเท่านั้น ไม่มีคำนำหรือคำอธิบายอื่น:
{"pick": <เลขลำดับรูป 1-${count}>, "description": "...", "warning": ""}`
}

/**
 * ผู้ใช้เลือกรูปเองแล้ว — ให้ AI บรรยายหน้าตาอย่างเดียว ห้ามเลือกรูปใหม่ทับ
 * ตอบรูปแบบเดียวกับ productPickPrompt ({"pick": 1, ...}) เพื่อใช้ parseProductPick ตัวเดียวกัน
 */
export function productDescribePrompt({ name = '', language = 'th' } = {}) {
  return `ดูรูปสินค้าที่แนบมา 1 รูป${name ? `\nสินค้านี้คือ: ${name}` : ''}
ผู้ใช้เลือกรูปนี้เป็นแบบให้ AI วาดการ์ตูนแล้ว ไม่ต้องเลือกรูปใหม่

**บรรยายหน้าตาสินค้าเป็น${language === 'en' ? 'ภาษาอังกฤษ' : 'ภาษาไทย'} 1–2 ประโยค**
บอกเฉพาะสิ่งที่ทำให้วาดออกมาแล้วเหมือน: รูปทรง · สีตัวสินค้าและสีชิ้นส่วน · ขนาดเทียบกับมือคน · วัสดุและพื้นผิว · ส่วนที่เป็นเอกลักษณ์
ห้ามพูดยี่ห้อ รุ่น ราคา สรรพคุณ หรือคำโฆษณา — บรรยายแค่สิ่งที่ตาเห็น
ถ้าในรูปมีมือคน ตัวหนังสือ หรือสติกเกอร์ทับอยู่ ให้บอกในช่อง warning

ตอบเป็น JSON ก้อนเดียวเท่านั้น ไม่มีคำนำหรือคำอธิบายอื่น:
{"pick": 1, "description": "...", "warning": ""}`
}

/** อ่านคำตอบของ ChatGPT จาก productPickPrompt — คืน null เมื่ออ่านไม่ได้ (ให้คนเรียกเลือกรูปแรกแทน) */
export function parseProductPick(text, count = 0) {
  const raw = String(text ?? '')
  const json = raw.match(/\{[\s\S]*\}/)?.[0]
  if (!json) return null
  let data
  try { data = JSON.parse(json) } catch { return null }
  const pick = Number(data.pick)
  if (!Number.isInteger(pick) || pick < 1 || (count && pick > count)) return null
  return {
    pick,
    description: String(data.description ?? '').trim().slice(0, 1000),
    warning: String(data.warning ?? '').trim().slice(0, 300),
  }
}

export function scriptPrompt(blueprint, title, { language = 'th', targetMinutes = 1, wordsPerMinute = 150, profile = null, theme = null, engage = false, product = null, insights = '' } = {}) {
  const vo = lang(language)
  const genre = CATEGORIES.find((category) => category.id === profile?.category)
  const length = lengthTarget(language, targetMinutes, wordsPerMinute, paceOf(profile)).split('\n')[0]
  const lineBudget = Math.max(8, Math.round(targetMinutes * wordsPerMinute / 7.5))
  return `${blueprint}

═══════════════════════════════════════
ทำ STAGE 2 ตามเอกสารข้างบน สำหรับหัวข้อนี้:

"${title}"
${scriptThemeRule(theme)}
**ภาษาของ narration: ${vo.name}** — เขียนทั้งเรื่องเป็นภาษานี้ภาษาเดียว
(ชื่อเรื่องเป็นคนละภาษากับ narration ได้ ไม่ต้องแปลชื่อเรื่อง)

${length}
ใช้ประมาณ ${lineBudget} ช่วงหายใจที่มีเนื้อหาครบ (บรรทัดละประมาณ ${language === 'th' ? '35–45 ตัวอักษรไทย' : '6–9 คำ'}) วางงบต่อช่วงก่อนเขียน ให้ฉากเปิดสั้นและเหลือพื้นที่ให้การเลือกกับผลลัพธ์ช่วงท้าย
${genre ? `หมวดของตอน: ${genre.name} · ${genre.topics}` : 'เลือกอารมณ์และโครงตามแนวที่ชื่อเรื่องสัญญาไว้'}

- ให้ผู้ชมรู้ตั้งแต่ช่วงต้นว่าเรื่องเกี่ยวกับใคร เขาต้องการอะไร มีปัญหาเดียวอะไร และอาจเสียอะไร ใช้การกระทำหรือความสัมพันธ์ถ่ายทอดแรงจูงใจ
- ภายในห้าวินาทีแรกให้คนดูเห็นสิ่งที่ผิดปกติ หรือเห็นตัวละครกำลังทำสิ่งที่แก้กลับยาก แล้วจึงให้ข้อมูลเท่าที่ต้องรู้เพื่อเข้าใจฉาก
- จัดเรื่องตามเหตุและผล ความพยายามครั้งแรกต้องเปลี่ยนเงื่อนไขของความพยายามถัดไป ใช้บทสนทนา การลงมือ หรือปฏิกิริยาแทนการไล่รายงานสถานะ ให้อาชีพและสถานที่มีผลต่อเรื่องนี้โดยตรง
- ให้การตัดสินใจสำคัญนำไปสู่ผลลัพธ์โดยตรง ใช้สิ่งที่คนดูเห็นก่อนแล้ว เลือกเก็บเฉพาะกฎ ฉาก และรายละเอียดที่ส่งผลต่อการเลือกหรือจุดจบ
- ใช้จังหวะตามแนว สืบสวนต้องเห็นหลักฐาน โรแมนซ์ให้ทั้งสองคนเลือก ตลกให้มุกย้อนเข้าปม ส่วนเรื่องที่ไม่ได้เป็นปริศนาใช้การเปลี่ยนความสัมพันธ์หรือความเข้าใจแทนการฝืนหักมุม
- ให้ฉากพาคนดูผ่านอารมณ์ที่ต่างกัน และปิดด้วยผลที่เกิดขึ้นจริง บทพูดสั้น หรือภาพที่ย้อนรับต้นเรื่อง การนับถอยหลัง การโทรศัพท์ และคำอธิบายเพิ่มใช้เฉพาะเมื่อทำให้ตัวละครต้องตัดสินใจ
- เขียนให้เข้าใจเมื่อฟังครั้งเดียว ใช้ภาษาพูดธรรมชาติ หนึ่งบรรทัดสื่อความคิดหลักหนึ่งอย่าง ตัดข้อมูลซ้ำ คำเปรียบเทียบซ้อน และตัวละครที่มีไว้เล่าข้อมูลอย่างเดียว
${block(productRule(product))}
${insightsRule(insights, 'script')}ข้อกำหนดของ output — สำคัญมาก อ่านให้ครบ:
- ตอบเป็น narration ล้วนในแชตโดยตรง อย่าสร้างไฟล์ให้ดาวน์โหลด
- ห้ามใส่ code block, markdown, หัวข้อ, bullet, visual cue, stage direction, วงเล็บกำกับ
- ห้ามมีคำนำหรือคำปิดท้ายใดๆ นอกจากตัว narration
- ${NO_HAVE_YOU_EVER}
- 1 บรรทัด = 1 ช่วงลมหายใจ ใช้ประโยคที่อ่านต่อกันลื่นและระบุว่าใครพูดผ่านตัวบท
- เว้นจังหวะด้วยวรรคตอนธรรมชาติ เลี่ยงการเว้นบรรทัดเปล่าสำหรับหยุดยาว
- ห้ามใส่ [pause] marker ใดๆ
- ${vo.person}${engage ? `\n${engageRule(language)}` : ''}`
}

// ป้ายหัวบทที่ ChatGPT ชอบแถมบนสุด แม้สั่งห้ามแล้ว: "บทพากย์ 1 นาที — ชื่อเรื่อง", "สคริปต์:", "Narration:"
// หัวข้อ markdown ที่แสดงบนจอไม่มี # แล้ว (แผงอ่านข้อความที่แสดง) จึงหลุดตัวกรอง "# หัวข้อ" ไปเป็นเสียงพากย์/ซับ
// ต้องตามด้วย ":" ขีด วงเล็บ ตัวเลข หรือ "ภาษา…" — "สคริปต์ชีวิตของเรา…" / "บทพากย์นี้…" เป็นเนื้อเรื่อง ไม่ตัด
const HEAD_LABEL = /^(บทพากย์|บทบรรยาย|บทพูด|สคริปต์|เสียงบรรยาย|ชื่อเรื่อง|narration|script|voice-?over)(?=$|\s*[:：\-–—(（\d]|\s+\d|ภาษา)/i
// บรรทัดบอกความยาว: "ความยาวประมาณ 1 นาที", "ครบหนึ่งนาที", "ประมาณ 1.5 นาที"
const LENGTH_NOTE = /^(ความยาว|ยาว|ครบ|ประมาณ|ราว|พอดี)\S*\s*~?(\d+(\.\d+)?|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)\s*(นาที|วินาที)\s*(ครับ|ค่ะ)?$/
// หมายเหตุจาก ChatGPT ถึงคนสั่ง (เจอบ่อยหลังสั่งปรับความยาว): "ตัดให้กระชับ ครบหนึ่งนาที", "หากต้องการให้ปรับ…", "Word count: 150"
// ขึ้นต้นด้วยกริยาของคนแก้บท ไม่ใช่ภาษาเล่าเรื่อง — "ตัดความโกรธทิ้งไป" ไม่โดน เพราะต้องเป็น "ตัดให้…"
const EDIT_NOTE = /^(ตัดให้|ปรับให้|ปรับความยาว|เรียบเรียงใหม่|เขียนใหม่ให้|ฉบับ(ปรับ|ใหม่|แก้|ตัด)|ยาวประมาณ|จำนวน(คำ|ตัวอักษร)|รวม(ประมาณ)?\s*~?\d[\d,]*\s*(ตัวอักษร|คำ)|หากต้องการ|ถ้าต้องการ|ต้องการให้(ปรับ|เพิ่ม|ตัด|แก้)|อยากให้(ปรับ|เพิ่ม|ตัด|แก้)|word count|let me know|if you('d)? like|want me to)/i
const isNote = (t) => t.length <= 80 && (LENGTH_NOTE.test(t) || EDIT_NOTE.test(t))

/** ตัดคำนำ/คำปิดท้าย/markdown ที่โมเดลชอบแถมมา ให้เหลือ narration ล้วนตาม OUTPUT 2 */
/**
 * ชวนคุยท้ายคลิป — ผู้ใช้ (8 พ.ย. 2026): "มีแต่คนดู ไม่มีใครตอบอะไรเลย" · ปิดได้ในกล่องตั้งค่าคลิป (script.engage = false)
 * คำถามต้องเกี่ยวกับเรื่องของคลิปนี้ ถามความเห็นหรือประสบการณ์ ให้คนดูอยากพิมพ์ตอบ
 */
export function engageRule(language = 'th') {
  const examples = {
    th: '"ถ้าเป็นคุณ จะทำอย่างไร?" · "ใครเคยเจอเหตุการณ์แบบนี้บ้าง? เล่าให้ฟังในคอมเมนต์หน่อย"',
    en: '"What would you do?" · "Has this ever happened to you? Tell us in the comments."',
  }
  return `- ปิดท้ายบทด้วยประโยคชวนคุย 1–2 บรรทัด ให้คนดูอยากพิมพ์ตอบในคอมเมนต์ — ถามความเห็นหรือประสบการณ์ที่เกี่ยวกับเรื่องนี้ตรงๆ เช่น ${examples[language] ?? examples.th}
  · ใช้ภาษาของ narration · เปลี่ยนคำถามให้เข้ากับเรื่อง ไม่ต้องใช้ตัวอย่างตรงตัว · น้ำเสียงเข้ากับคลิป (สุภาพ ไม่เร่งเร้า)
  · ข้อนี้มีผลเหนือข้อ "ไม่ถามคนดู" หรือ "ห้ามมีคำปิดท้าย" ด้านบน เฉพาะประโยคชวนคุยท้ายบทนี้ · ห้ามขอไลก์/กดติดตาม/แชร์`
}

/** ตัดคำนำ/คำปิดท้าย/markdown ที่โมเดลชอบแถมมา ให้เหลือ narration ล้วนตาม OUTPUT 2 */
export function cleanScript(text) {
  const lines = text
    .replace(/^```[\w]*\n?|```$/gm, '')
    .split('\n')
    .filter((line) => {
      const t = line.trim()
      if (/^#{1,6}\s/.test(t)) return false // หัวข้อ
      if (/^[-*+]\s/.test(t)) return false // bullet
      if (/^\[.*\]$/.test(t)) return false // [visual cue]
      if (/^\(.*\)$/.test(t)) return false // (stage direction)
      return true
    })
    .join('\n')
    .replace(/\*\*|__/g, '')
    // ป้ายอธิบายท้ายบรรทัดในฉากตัวอย่าง ("… ← ① เฉลย") ถ้าโมเดลลอกมาด้วย — ลูกศรไม่มีในบทพากย์จริง
    // ปล่อยไว้จะถูกพากย์และขึ้นซับว่า "ลูกศร หนึ่ง เฉลย" · ทั้งบรรทัดเหลือแต่ป้าย = ทิ้งบรรทัด
    .replace(/[ \t]*←.*$/gm, '')
    .split('\n')
  // ป้ายหัวบท/หมายเหตุ เฉพาะบรรทัดบนสุดก่อนเริ่มเนื้อเรื่อง และบรรทัดท้ายสุดหลังจบเนื้อเรื่อง — กลางเรื่องไม่แตะ
  while (lines.length) {
    const t = lines[0].trim()
    if (t && !((t.length <= 80 && HEAD_LABEL.test(t)) || isNote(t))) break
    lines.shift()
  }
  while (lines.length) {
    const t = lines.at(-1).trim()
    if (t && !isNote(t)) break
    lines.pop()
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** ดึงตารางหัวข้อจากคำตอบ STAGE 1 */
export function parseTopics(text) {
  // ChatGPT แสดง markdown table เป็น <table> → innerText ได้คอลัมน์คั่นด้วย tab ไม่ใช่ |
  return [...text.matchAll(/^\|?[ \t]*(\d+)[ \t]*[|\t][ \t]*([^|\t\n]+?)[ \t]*(?:[|\t]|$)/gm)]
    .map((m) => ({ n: Number(m[1]), title: m[2].trim() }))
    .filter((t) => t.title && !/^-+$/.test(t.title) && t.title.toLowerCase() !== 'video title')
}

/** ประมาณความยาวคลิปก่อนยิง TTS จริง — ใช้เช็คว่าสคริปต์ยาวพอสำหรับ n นาทีไหม */
export function estimateMinutes(script, wordsPerMinute = 150, pace = 'normal') {
  // pace 'calm' อ่านช้า + เว้นจังหวะนาน → ตัวอักษรเท่ากันใช้เวลานานกว่า
  // ไทยไม่เว้นวรรคระหว่างคำ → นับตัวอักษรไทยแล้วหารด้วยความยาวคำเฉลี่ย
  // 5.4 ตัว/คำ ที่ 150 คำ/นาที = ~13.5 ตัว/วินาที — วัดจากเสียงพากย์จริง 8 คลิป (12.5–14.3 ตัว/วิ, ต.ค. 2026)
  // เดิมใช้ 4.5 ทำให้ประเมินยาวเกินจริง ~20% → บทที่ยาวพอดีถูกตีว่า "ยาวผิดเป้า" แล้วสั่งเขียนใหม่วนหลายรอบ
  const thaiChars = (script.match(/[฀-๿]/g) || []).length
  const otherWords = (script.replace(/[฀-๿]/g, ' ').match(/[\p{L}\p{N}]+/gu) || []).length
  return (thaiChars / THAI_CHARS_PER_WORD + otherWords) / (wordsPerMinute * paceFactor(pace))
}

/** `my topic!` → `my_topic` ใช้เป็นชื่อโฟลเดอร์และชื่อไฟล์ script */
export function slugify(title) {
  return String(title)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60)
}

/** แนวทางจากยอดดูจริงของเพจ (โหมดวิเคราะห์ pipeline/lib/analysis.mjs) — ใช้ได้เท่าที่ไม่ขัดกฎอื่นใน prompt */
export function insightsRule(insights, kind) {
  if (!insights) return ''
  return `
**แนวทางจากยอดดูจริงของเพจเรา** — ${kind === 'script' ? 'ใช้กับวิธีเปิดเรื่องและเขียนบท' : 'ใช้เลือกเรื่อง ตั้งชื่อ และให้คะแนน'} เท่าที่ไม่ขัดกับกฎอื่นในคำสั่งนี้ ถ้าขัดให้ยึดกฎอื่น และห้ามทำเรื่องเดิมซ้ำ:
${insights}
`
}
