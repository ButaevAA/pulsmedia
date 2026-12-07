/** Admin brendi: V26 masthead’idagi “puls.” so‘z belgisi (Georgia 700, qora). */
const word = { font: "700 1em/1 Georgia, 'Times New Roman', serif", color: 'var(--theme-text, #111)' } as const

export const Logo = () => (
  <span style={{ ...word, fontSize: 56, letterSpacing: '-3px' }} aria-label="puls. CMS">
    puls.
  </span>
)

export const Icon = () => (
  <span style={{ ...word, fontSize: 22, letterSpacing: '-1px' }} aria-hidden>
    p.
  </span>
)
