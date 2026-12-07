import type { GlobalConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

/** Bosh sahifa tanlovi (V26 bloklari tartibida). */
export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: 'Bosh sahifa',
  admin: { group: 'Kontent' },
  access: { read: () => true, update: isEditorOrAdmin },
  versions: { drafts: true, max: 50 },
  fields: [
    { name: 'lead', type: 'relationship', relationTo: 'articles', label: 'Kun markazida' },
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
        { name: 'topic', type: 'relationship', relationTo: 'topics' },
        { name: 'items', type: 'relationship', relationTo: 'articles', hasMany: true, maxRows: 3 },
      ],
    },
  ],
}
