/** O‘zbekistonga oid (geoCoverage = uzbekistan) materiallar birinchi; tartib barqaror, ichida sana bo‘yicha. */
export function homeOrder<T extends { geoCoverage?: string | null }>(pool: T[]): T[] {
  const local = pool.filter((a) => a.geoCoverage === 'uzbekistan')
  return [...local, ...pool.filter((a) => a.geoCoverage !== 'uzbekistan')]
}
