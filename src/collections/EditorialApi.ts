import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'

import { isAdmin, isEditorOrAdmin } from '../access'
import { EDITORIAL_SCOPES } from '../lib/editorial-api/scopes'

/**
 * Nashr API’si (docs/editorial-api/API_HANDOFF.md): servis hisoblari uchun kalitlar, so‘rovlar jurnali va idempotentlik.
 * Kalitning o‘zi hech qayerda saqlanmaydi: faqat SHA-256 xeshi. Kalit CLI bilan yaratiladi (scripts/editorial-api-keys.ts),
 * admin panelda faqat ko‘rish va bekor qilish mumkin.
 */

/** Admin “Bekor qilish”ni belgilasa — vaqt yoziladi; bekor qilingan kalit qayta tiklanmaydi. */
const revokeStamp: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (originalDoc?.revokedAt) return { ...data, revoked: true, revokedAt: originalDoc.revokedAt }
  if (data.revoked && !data.revokedAt) return { ...data, revokedAt: new Date().toISOString() }
  return data
}

export const EditorialApiKeys: CollectionConfig = {
  slug: 'editorial-api-keys',
  labels: { singular: 'API kaliti', plural: 'API kalitlari' },
  admin: {
    useAsTitle: 'name',
    group: 'Tizim',
    defaultColumns: ['name', 'keyId', 'environment', 'scopes', 'revoked', 'expiresAt', 'lastUsedAt'],
    description: 'Nashr API’si kalitlari (masalan, Hamdam). Yangi kalit va almashtirish — CLI: scripts/editorial-api-keys.ts. Bu yerda faqat bekor qilish.',
  },
  access: {
    read: isAdmin,
    // Yaratish faqat CLI (Local API): kalit bir marta ko‘rsatilishi va faylga yozilishi kerak.
    create: () => false,
    update: isAdmin,
    // O‘chirilmaydi: jurnal bog‘lanishlari saqlanib qolsin. O‘rniga bekor qilinadi.
    delete: () => false,
  },
  hooks: { beforeChange: [revokeStamp] },
  fields: [
    { name: 'name', type: 'text', label: 'Nomi', required: true },
    { name: 'keyId', type: 'text', label: 'Kalit ID (ochiq qism)', required: true, unique: true, index: true, admin: { readOnly: true } },
    // Maxfiy qismning SHA-256 xeshi. Hech kim o‘qiy olmaydi (faqat server, overrideAccess).
    { name: 'secretHash', type: 'text', required: true, access: { read: () => false, update: () => false }, admin: { hidden: true } },
    {
      name: 'environment',
      type: 'select',
      label: 'Muhit',
      required: true,
      options: [
        { label: 'Sinov (test)', value: 'test' },
        { label: 'Asosiy (live)', value: 'live' },
      ],
      admin: { readOnly: true },
    },
    {
      name: 'scopes',
      type: 'select',
      hasMany: true,
      label: 'Ruxsatlar',
      required: true,
      options: EDITORIAL_SCOPES.map((s) => ({ label: s, value: s })),
      admin: { readOnly: true },
    },
    { name: 'serviceUser', type: 'relationship', relationTo: 'users', label: 'Servis hisobi', required: true, admin: { readOnly: true } },
    { name: 'expiresAt', type: 'date', label: 'Amal qilish muddati', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'revoked', type: 'checkbox', label: 'Bekor qilingan', defaultValue: false, admin: { description: 'Belgilansa, kalit darhol ishlamaydi. Qaytarib bo‘lmaydi.' } },
    { name: 'revokedAt', type: 'date', label: 'Bekor qilingan vaqt', access: { update: () => false }, admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'replacedBy', type: 'text', label: 'O‘rniga yaratilgan kalit ID', admin: { readOnly: true } },
    { name: 'lastUsedAt', type: 'date', label: 'Oxirgi foydalanish', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
  ],
}

export const EDITORIAL_LOG_ACTIONS = ['whoami', 'media.upload', 'media.read', 'article.create', 'article.read', 'article.update', 'article.publish', 'unknown'] as const

export const EditorialApiLog: CollectionConfig = {
  slug: 'editorial-api-log',
  labels: { singular: 'API so‘rovi', plural: 'API jurnali' },
  admin: {
    useAsTitle: 'requestId',
    group: 'Tizim',
    defaultColumns: ['createdAt', 'serviceUser', 'action', 'status', 'outcome', 'article', 'requestId'],
    description: 'Nashr API’si so‘rovlari: kim, qaysi amal, qachon, qaysi material, natija va so‘rov ID. Yozuvlar avtomatik.',
  },
  defaultSort: '-createdAt',
  access: { read: isEditorOrAdmin, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'requestId', type: 'text', label: 'So‘rov ID', index: true, admin: { readOnly: true } },
    { name: 'apiKey', type: 'relationship', relationTo: 'editorial-api-keys', label: 'Kalit', admin: { readOnly: true } },
    { name: 'keyId', type: 'text', label: 'Kalit ID', index: true, admin: { readOnly: true } },
    { name: 'serviceUser', type: 'relationship', relationTo: 'users', label: 'Servis hisobi', admin: { readOnly: true } },
    { name: 'action', type: 'select', label: 'Amal', options: EDITORIAL_LOG_ACTIONS.map((a) => ({ label: a, value: a })), index: true, admin: { readOnly: true } },
    { name: 'method', type: 'text', label: 'Metod', admin: { readOnly: true } },
    { name: 'path', type: 'text', label: 'Yo‘l', admin: { readOnly: true } },
    { name: 'status', type: 'number', label: 'HTTP holat', admin: { readOnly: true } },
    { name: 'outcome', type: 'text', label: 'Natija (kod)', admin: { readOnly: true } },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Material', index: true, admin: { readOnly: true } },
    { name: 'media', type: 'relationship', relationTo: 'media', label: 'Media', admin: { readOnly: true } },
    { name: 'idempotencyReplay', type: 'checkbox', label: 'Idempotent takror', admin: { readOnly: true } },
    { name: 'durationMs', type: 'number', label: 'Davomiylik (ms)', admin: { readOnly: true } },
  ],
}

export const EditorialApiIdempotency: CollectionConfig = {
  slug: 'editorial-api-idempotency',
  labels: { singular: 'Idempotentlik yozuvi', plural: 'Idempotentlik yozuvlari' },
  admin: { hidden: true },
  // Faqat server (Local API, overrideAccess).
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  indexes: [{ fields: ['keyId', 'idemKey'], unique: true }],
  fields: [
    { name: 'keyId', type: 'text', required: true },
    { name: 'idemKey', type: 'text', required: true },
    { name: 'operation', type: 'text', required: true },
    { name: 'requestHash', type: 'text', required: true },
    { name: 'state', type: 'select', required: true, defaultValue: 'pending', options: ['pending', 'done'].map((v) => ({ label: v, value: v })) },
    { name: 'status', type: 'number' },
    { name: 'response', type: 'json' },
    { name: 'expiresAt', type: 'date', required: true, index: true },
  ],
}
