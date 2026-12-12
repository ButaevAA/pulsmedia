import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

/**
 * Crawl log importlari jurnali: bir fayl ikki marta sanalmasin (sha256 noyob).
 * Xom IP/User-Agent saqlanmaydi — faqat fayl xeshi, nomi, qatorlar soni va davr.
 */
export const CrawlImports: CollectionConfig = {
  slug: 'crawl-imports',
  labels: { singular: 'Crawl log importi', plural: 'Crawl log importlari' },
  admin: {
    group: 'Tahlil',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'periodFrom', 'periodTo', 'lines', 'botHits', 'createdAt'],
    description: 'Caddy JSON access log importlari. Yangi import: POST /api/analytics-daily/import-crawl/ (multipart “file”).',
  },
  access: { read: isEditorOrAdmin, create: () => false, update: () => false, delete: () => false },
  defaultSort: '-createdAt',
  fields: [
    { name: 'sha256', type: 'text', required: true, unique: true, index: true, label: 'Fayl xeshi (sha256)', admin: { readOnly: true } },
    { name: 'filename', type: 'text', label: 'Fayl nomi', admin: { readOnly: true } },
    { name: 'lines', type: 'number', label: 'Qatorlar', admin: { readOnly: true } },
    { name: 'botHits', type: 'number', label: 'Bot so‘rovlari', admin: { readOnly: true } },
    { name: 'verifiedHits', type: 'number', label: 'Tasdiqlangan bot so‘rovlari', admin: { readOnly: true } },
    { name: 'skipped', type: 'number', label: 'O‘qilmagan qatorlar', admin: { readOnly: true } },
    { name: 'periodFrom', type: 'text', label: 'Davr boshi (YYYY-MM-DD)', admin: { readOnly: true } },
    { name: 'periodTo', type: 'text', label: 'Davr oxiri (YYYY-MM-DD)', admin: { readOnly: true } },
    { name: 'verificationNotes', type: 'json', label: 'Tekshiruv manbalari holati', admin: { readOnly: true } },
    { name: 'createdBy', type: 'relationship', relationTo: 'users', label: 'Kim yukladi', admin: { readOnly: true } },
  ],
}
