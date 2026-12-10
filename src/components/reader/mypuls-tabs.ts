/** Mening Puls’im tablari (V26 #/mypuls/{feed,updates,following,settings} → ?tab=). */
export const MYPULS_TABS = ['feed', 'updates', 'following', 'settings'] as const
export type MyPulsTab = (typeof MYPULS_TABS)[number]
