/**
 * V26 P25_PROMO moduli (Telegram bannerlari) — V26 dan so‘zma-so‘z ko‘chirilgan.
 * SVG matnlari va o‘lchamlari o‘zgartirilmaydi: dizayn V26 bilan bir xil bo‘lishi shart.
 * Farq: telefon maketi data URI o‘rniga statik fayldan olinadi.
 */
import type { Locale } from './i18n'

export const PHONE_ASSET = '/assets/v26/puls-phones-mockup.webp'
/** 2x nusxa, 960×640 bilan bir xil nisbat (260px ko‘rinish uchun): maqola oxiridagi blokda srcset bilan. */
export const PHONE_ASSET_522 = '/assets/v26/puls-phones-mockup-522.webp'
export const CHANNEL_URL = 'https://t.me/pulsnotes'

type PromoText = {
  kicker: string
  lead: string[]
  mobile: string[]
  feed: string[]
  rail: string[]
  join: string
  short: string
  end: string
  desc: string
  section: string
  topic: string
}
 const text: Record<Locale, PromoText> = {
 uz:{kicker:'TELEGRAM',lead:['Bank va fintex','dayjest.'],mobile:['Bank va fintex','dayjest.'],feed:['Yangiliklar.','Telegram’da.'],rail:['Yangiliklar.','Tahlillar.','Dayjestlar.'],join:'Telegram kanaliga qo‘shilish',short:'Kanalga qo‘shilish',end:'Bank, to‘lov va fintex yangiliklari — Telegram’da.',desc:'Yangiliklar, tahlillar hamda Tongi va Kechki Puls dayjestlari.',section:'Valyuta va pul haqidagi yangiliklar — Telegram’da.',topic:'Bank va fintex mavzularini Telegram’da kuzating.'},
 ru:{kicker:'TELEGRAM',lead:['Банки и финтех.','Главное за день.'],mobile:['Банки и финтех.','Главное за день.'],feed:['Главные новости.','В Telegram.'],rail:['Новости.','Аналитика.','Дайджесты.'],join:'Подписаться в Telegram',short:'Подписаться',end:'Новости банков, платежей и финтеха — в Telegram.',desc:'Новости, аналитика, утренний и вечерний дайджесты Puls.',section:'Новости валют и финансов — в Telegram.',topic:'Следите за банками и финтехом в Telegram.'},
 en:{kicker:'TELEGRAM',lead:['Banking & fintech.','Your daily brief.'],mobile:['Banking & fintech.','Your daily brief.'],feed:['The day’s news.','On Telegram.'],rail:['News.','Analysis.','Daily briefs.'],join:'Join our Telegram channel',short:'Join channel',end:'Banking, payments and fintech news — on Telegram.',desc:'News, analysis, and the morning and evening Puls digests.',section:'Currency and finance news — on Telegram.',topic:'Follow banking and fintech topics on Telegram.'}
};
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (x: unknown) => String(x).replace(/[&<>"']/g, (c) => ESC[c] ?? c)
const lang = (l: string): Locale => (Object.hasOwn(text, l) ? (l as Locale) : 'uz')
const serif="Georgia,'Times New Roman',serif",sans="Arial,Helvetica,sans-serif";
export function plane(x: number, y: number, size: number, color: string){return '<g transform="translate('+x+' '+y+') scale('+(size/24)+')" fill="none" stroke="'+color+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/></g>';}
export function inlinePlane(size: number, color: string){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true">'+plane(0,0,24,color)+'</svg>';}
function t(x: number, y: number, value: string, size: number, color = '#111', font = serif, weight = '700'){return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-family="'+font+'" font-weight="'+weight+'">'+esc(value)+'</text>';}
function phone(x: number, y: number, w: number, h: number){return '<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" href="'+PHONE_ASSET+'" preserveAspectRatio="xMidYMid meet"/>';}
export function promoSvg(kind: 'leader' | 'rail' | 'mobile', locale: string = 'uz', variant: 'default' | 'feed' = 'default') {
 const l = lang(locale), c = text[l]
 if(kind==='leader')return '<svg xmlns="http://www.w3.org/2000/svg" width="970" height="250" viewBox="0 0 970 250" aria-hidden="true" focusable="false"><rect width="970" height="250" fill="#edf5fa"/><circle cx="834" cy="100" r="222" fill="#dfedf6"/><path d="M0 249.5h970" stroke="#c6dce9"/>'+t(28,42,'puls.',29)+t(115,40,c.kicker,13,'#0274b6',sans,'700')+t(28,92,c.lead[0]!,l==='ru'?35:38)+t(28,136,c.lead[1]!,38)+'<rect x="28" y="165" width="282" height="49" rx="3" fill="#0274b6"/>'+plane(42,179,19,'#fff')+t(73,195,c.join,l==='en'?15:15.5,'#fff',sans)+t(330,195,'@pulsnotes',15,'#42667c',sans,'400')+phone(536,-10,437,291)+'</svg>';
 if(kind==='rail')return '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="500" viewBox="0 0 300 500" aria-hidden="true" focusable="false"><rect width="300" height="500" fill="#123247"/><circle cx="235" cy="302" r="171" fill="#1b455e"/>'+t(24,47,'puls.',41,'#fff')+t(24,73,c.kicker+' · @pulsnotes',12,'#b5daee',sans,'400')+c.rail.map((s, i) =>t(24,112+i*36,s,l==='ru'?30:31,'#fff')).join('')+phone(-34,176,368,245)+'<rect x="24" y="425" width="252" height="49" rx="3" fill="#fff"/>'+plane(37,440,18,'#0274b6')+t(65,455,c.join,l==='en'?13.1:l==='ru'?13.4:13.6,'#123247',sans)+t(104,490,'@pulsnotes',12,'#b5daee',sans,'400')+'</svg>';
 const lines=variant==='feed'?c.feed:c.mobile;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300" viewBox="0 0 640 300" aria-hidden="true" focusable="false"><rect width="640" height="300" fill="#edf5fa"/><circle cx="564" cy="118" r="220" fill="#dcecf6"/>'+t(24,47,'puls.',40)+t(133,44,c.kicker,19,'#0274b6',sans)+t(24,101,lines[0]!,l==='en'?33:l==='ru'?33:37)+t(24,145,lines[1]!,l==='ru'?33:37)+phone(308,10,360,240)+'<rect x="24" y="205" width="314" height="64" rx="4" fill="#0274b6"/>'+plane(43,224,25,'#fff')+t(84,247,c.short,26,'#fff',sans)+t(413,281,'@pulsnotes',20,'#315a74',sans,'400')+'</svg>';
}

export const promoText = (locale: string): PromoText => text[lang(locale)]
