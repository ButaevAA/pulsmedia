/**
 * V26 dan olingan asosiy dizayn tokenlari (ma’lumot uchun).
 * Haqiqiy manba: src/styles/v26/*.css (asl tartibda). Bu yerdagi qiymatlar
 * V26 kaskadining yakuniy natijasi bilan bir xil bo‘lishi kerak.
 */
export const colors = {
  bg: '#fff',
  paper: '#fff',
  ink: '#111',
  sub: '#555',
  line: '#d8d8d8',
  accent: '#0274b6', // --pn-green: urg‘u va Telegram tugmalari
  soft: '#f1f3f4',
  cover: '#edf1f3',
  covertext: '#111',
  covermuted: '#4e6d78',
} as const

export const fonts = {
  serif: 'Georgia, "Times New Roman", serif',
  sans: 'Arial, Helvetica, sans-serif',
} as const

export const layout = {
  maxWidth: 1440,
  rightRail: 300,
} as const

/** V26 dagi asosiy breakpointlar (px). To‘liq ro‘yxat CSS ichida. */
export const breakpoints = {
  wide: 1450,
  rail: 1180,
  tablet: 920,
  nav: 760,
  mobile: 680,
  small: 480,
  tiny: 360,
} as const

/** Tayyorlik mezonlaridagi tekshiriladigan kengliklar. */
export const qaWidths = [360, 390, 768, 1280, 1440] as const
