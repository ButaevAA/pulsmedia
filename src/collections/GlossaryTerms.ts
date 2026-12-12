import type { CollectionConfig, TextFieldSingleValidation } from 'payload'

import { isEditorOrAdmin, publishedOrLoggedIn } from '../access'
import { revalidateSite } from '../hooks/revalidate'
import { glossarySlugError } from '../lib/glossary'
import { slugify } from '../lib/slugify'

/** Slug: ASCII va shu tilda yagona. */
const validateSlug: TextFieldSingleValidation = async (value, { req, id }) => {
  const err = glossarySlugError(value)
  if (err) return err
  if (!value) return true
  const dup = await req.payload.find({
    collection: 'glossary-terms',
    locale: req.locale ?? undefined,
    depth: 0,
    limit: 1,
    draft: true,
    where: { and: [{ slug: { equals: value } }, ...(id ? [{ id: { not_equals: id } }] : [])] },
    req,
  })
  return dup.docs.length ? 'Bu slug shu tilda boshqa atamada bor.' : true
}

/**
 * Lug‘at atamalari (PLAN.md 11 “Lug‘at”, 12.3 PR 9, addendum 5 “Glossary”).
 * URL: /uz/lugat/{slug}/, /ru/slovar/{slug}/, /en/glossary/{slug}/ — slug har tilda alohida (ASCII).
 * Atama faqat nomi, slugi va qisqa ta’rifi kiritilgan tilda chiqadi; ta’riflar faqat tasdiqlangan manbadan.
 */
export const GlossaryTerms: CollectionConfig = {
  slug: 'glossary-terms',
  labels: { singular: 'Atama', plural: 'Lug‘at' },
  admin: {
    useAsTitle: 'term',
    group: 'Bilimlar bazasi',
    defaultColumns: ['term', 'slug', '_status', 'updatedAt'],
    listSearchableFields: ['term', 'shortDefinition'],
    description: 'Atama sahifalari: /uz/lugat/…, /ru/slovar/…, /en/glossary/…. Til sahifasi faqat atama, slug va qisqa ta’rif shu tilda kiritilganda chiqadi.',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  access: { read: publishedOrLoggedIn, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)], afterDelete: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    { name: 'term', type: 'text', required: true, localized: true, label: 'Atama' },
    {
      name: 'slug',
      type: 'text',
      localized: true,
      index: true,
      label: 'Slug',
      validate: validateSlug,
      admin: { description: 'ASCII, har tilda alohida (masalan: bnpl). Bo‘sh qolsa atamadan avtomatik.' },
      hooks: { beforeValidate: [({ value, siblingData }) => value || (typeof siblingData?.term === 'string' && siblingData.term ? slugify(siblingData.term) : value)] },
    },
    { name: 'shortDefinition', type: 'textarea', localized: true, label: 'Qisqa ta’rif', admin: { description: 'Bir-ikki gap: sarlavha ostida va ro‘yxatda ko‘rinadi.' } },
    { name: 'explanation', type: 'richText', localized: true, label: 'To‘liq izoh' },
    { name: 'example', type: 'textarea', localized: true, label: 'Misol' },
    {
      name: 'aliases',
      type: 'array',
      label: 'Boshqa nomlar va yozilishlar',
      admin: { description: 'Transliteratsiya, qisqartma, kirill yozuvi (masalan: “nasiya”, “Buy now, pay later”).' },
      fields: [{ name: 'value', type: 'text', required: true }],
    },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular', admin: { position: 'sidebar' } },
    { name: 'relatedArticles', type: 'relationship', relationTo: 'articles', hasMany: true, label: 'Tegishli materiallar' },
    { name: 'relatedTerms', type: 'relationship', relationTo: 'glossary-terms', hasMany: true, label: 'Bog‘liq atamalar', filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true) },
    { name: 'sources', type: 'relationship', relationTo: 'sources', hasMany: true, label: 'Manbalar' },
  ],
}
