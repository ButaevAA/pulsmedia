// V26 dagi offline ikonka to‘plami (pnIconPaths) — aynan ko‘chirilgan.
export const iconPaths = {
  "arrow-left": "<path d=\"m12 5-7 7 7 7m-7-7h15\"/>",
  "arrow-right": "<path d=\"m12 5 7 7-7 7M4 12h15\"/>",
  "arrow-up-right": "<path d=\"M7 7h10v10M7 17 17 7\"/>",
  "bookmark": "<path d=\"M6 3h12v18l-6-4-6 4V3Z\"/>",
  "bookmark-check": "<path d=\"M6 3h12v18l-6-4-6 4V3Zm3 7 2 2 4-4\"/>",
  "check": "<path d=\"m4 12 5 5L20 6\"/>",
  "copy": "<rect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M16 8V3H3v13h5\"/>",
  "download": "<path d=\"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5\"/>",
  "instagram": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M17.5 6.5h.01\"/>",
  "landmark": "<path d=\"m3 8 9-5 9 5H3Zm2 3v7m5-7v7m4-7v7m5-7v7M3 21h18\"/>",
  "link": "<path d=\"m10 13 4-4m-6 6-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 2 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0\"/>",
  "linkedin": "<path d=\"M5 9v11M5 4v.1M10 20V9h4v2c2-4 6-2 6 1v8M14 20v-7\"/>",
  "menu": "<path d=\"M3 6h18M3 12h18M3 18h18\"/>",
  "plus": "<path d=\"M12 4v16M4 12h16\"/>",
  "scan-line": "<path d=\"M8 3H4v4m12-4h4v4M8 21H4v-4m12 4h4v-4M4 12h16\"/>",
  "search": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m16 16 4 4\"/>",
  "send": "<path d=\"m21 3-6.5 18-4-7.5L3 9.5 21 3Z\"/><path d=\"m10.5 13.5 5-5\"/>",
  "share-2": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><path d=\"m8.7 10.5 6.6-4m-6.6 7 6.6 4\"/>",
  "sparkles": "<path d=\"m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3L12 3ZM4 3v4M2 5h4m13 12v4m-2-2h4\"/>",
  "user": "<circle cx=\"12\" cy=\"7\" r=\"4\"/><path d=\"M4 21v-2a8 8 0 0 1 16 0v2\"/>",
  "volume-2": "<path d=\"m11 5-6 4H2v6h3l6 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14\"/>",
  "wallet": "<path d=\"M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7m14 6h4v4h-4v-4Z\"/>",
  "x": "<path d=\"m5 5 14 14M5 19 19 5\"/>",
} as const

export type IconName = keyof typeof iconPaths
