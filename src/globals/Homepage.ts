import type { GlobalConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { revalidateHome } from '../hooks/revalidate'
import { previewLocale, previewURL } from '../lib/preview'

/** Bosh sahifa tanlovi (V26 bloklari tartibida). */
export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: 'Bosh sahifa',
  admin: { group: 'Kontent', livePreview: { url: ({ locale }) => previewURL(`/${previewLocale(locale)}/`) } },
  access: { read: () => true, update: isEditorOrAdmin },
  versions: { drafts: true, max: 50 },
  // Faqat bosh sahifalar; draft saqlash saytga ta’sir qilmaydi.
  hooks: { afterChange: [async ({ doc }) => (doc?._status === 'draft' ? doc : (await revalidateHome(), doc))] },
  fields: [
    {
      name: 'mode',
      type: 'select',
      defaultValue: 'auto',
      required: true,
      label: 'Yangiliklar bloklari',
      options: [
        { label: 'Avtomatik: eng so‘nggi O‘zbekiston yangiliklari tepada', value: 'auto' },
        { label: 'Qo‘lda: quyidagi tanlov', value: 'manual' },
      ],
      admin: {
        description:
          'Avtomatik rejimda “Kun markazida”, “So‘nggi yangiliklar”, “Muharrir tanlovi”, tahlil va izohlar har yangi nashrdan keyin o‘zi yangilanadi. Qo‘lda tanlov faqat “Qo‘lda” rejimida ishlaydi.',
      },
    },
    { name: 'lead', type: 'relationship', relationTo: 'articles', label: 'Kun markazida' },
    {
      name: 'latest',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      maxRows: 4,
      label: 'So‘nggi yangiliklar',
      admin: { description: 'Bo‘sh bo‘lsa — eng yangi xabarlar avtomatik chiqadi.' },
    },
    { name: 'editorsPicks', type: 'relationship', relationTo: 'articles', hasMany: true, maxRows: 6, label: 'Muharrir tanlovi' },
    { name: 'dossiers', type: 'relationship', relationTo: 'topics', hasMany: true, maxRows: 3, label: 'Mavzuning butun tarixi (dossyelar)' },
    { name: 'analysis', type: 'relationship', relationTo: 'articles', hasMany: true, maxRows: 3, label: 'Tahlil va katta mavzular' },
    { name: 'explainers', type: 'relationship', relationTo: 'articles', hasMany: true, maxRows: 3, label: 'Amaliy izohlar' },
    { name: 'followTopics', type: 'relationship', relationTo: 'topics', hasMany: true, maxRows: 3, label: 'Mavzuni kuzating' },
    {
      name: 'timeline',
      type: 'group',
      label: 'Davomiy kuzatuv',
      fields: [
        { name: 'title', type: 'text', localized: true, label: 'Sarlavha' },
        { name: 'topic', type: 'relationship', relationTo: 'topics' },
        { name: 'items', type: 'relationship', relationTo: 'articles', hasMany: true, maxRows: 3 },
      ],
    },
  ],
}
