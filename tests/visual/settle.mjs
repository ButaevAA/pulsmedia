/**
 * Skrinshotdan oldin sahifani barqarorlashtirish (V26 va sayt uchun bir xil):
 * lazy rasmlar darhol yuklanadi, barcha rasmlar tugashi kutiladi, animatsiyalar o‘chiriladi.
 * @param {import('playwright').Page} page
 */
export async function settle(page) {
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' })
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.loading = 'eager'
    })
    await Promise.all(
      [...document.images].map((img) => (img.complete ? null : new Promise((r) => img.addEventListener('load', r, { once: true }) || img.addEventListener('error', r, { once: true })))),
    )
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(200)
}

/**
 * Rasmlar mazmuni niqoblanadi (joyi va o‘lchami baribir solishtiriladi): sayt bir xil rasmning
 * kichikroq variantini (srcset) yuklashi mumkin, piksel qayta o‘lchash farqi esa dizayn farqi emas.
 * Rasm fayllarining o‘zi V26 bilan bir xilligi assets manifest (md5) orqali tekshiriladi.
 * @param {import('playwright').Page} page
 */
export function shotOptions(page) {
  return { mask: [page.locator('img')], maskColor: '#ff00ff' }
}
