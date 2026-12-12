import type { Field, FilterOptions } from 'payload'

import { publicOwnershipAfterRead } from '../hooks/entities'

/**
 * Bilimlar bazasi (PLAN.md 12.2 qaror 2, 12.3 PR 9; addendum 5): Organizations kengaytmasi.
 * Barcha maydonlar ixtiyoriy: noma’lum qiymat bo‘sh qoladi (nol yoki taxmin emas). Har fakt imkon qadar `sources` hujjatiga bog‘lanadi.
 * Public sahifada faqat to‘ldirilgan qiymatlar ko‘rinadi; egalik — faqat “Tasdiqlangan” qatorlar.
 */

const dayOnly = { date: { pickerAppearance: 'dayOnly' as const } }
const sourceRef = (description = 'Shu fakt tayanadigan manba (Manbalar ro‘yxatidan).'): Field => ({
  name: 'sourceRef',
  type: 'relationship',
  relationTo: 'sources',
  label: 'Manba',
  admin: { description },
})
const regulatorsOnly: FilterOptions = () => ({ type: { in: ['regulator', 'government'] } })

export const knowledgeBaseFields: Field[] = [
  {
    type: 'collapsible',
    label: 'Bilimlar bazasi: rekvizitlar',
    admin: { initCollapsed: true, description: 'Faqat tasdiqlangan ma’lumot. Bilinmasa bo‘sh qoldiring.' },
    fields: [
      {
        type: 'row',
        fields: [
          { name: 'legalName', type: 'text', localized: true, label: 'Yuridik nomi', admin: { description: 'Masalan: “Xalq banki” ATB.' } },
          { name: 'brandName', type: 'text', label: 'Brend nomi', admin: { description: 'Bozordagi qisqa nom (nomdan farq qilsa).' } },
          {
            name: 'country',
            type: 'text',
            label: 'Davlat (ISO kodi)',
            // Funksiya: DB ustuniga default yozilmaydi — mavjud tashkilotlar “noma’lum” bo‘lib qoladi.
            // UZ faqat admin’da muharrir yaratganda taklif qilinadi; seed/import (foydalanuvchisiz) davlatni o‘ylab topmaydi.
            defaultValue: ({ user }: { user?: unknown }) => (user ? 'UZ' : undefined),
            maxLength: 2,
            admin: { description: 'Ikki harfli kod: UZ, KZ, GB, AE…' },
            validate: (v: unknown) => (v == null || v === '' || /^[A-Z]{2}$/.test(String(v)) ? true : 'Ikki katta lotin harfi (masalan, UZ).'),
          },
        ],
      },
      {
        name: 'identifiers',
        type: 'group',
        label: 'Identifikatorlar',
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'inn', type: 'text', label: 'STIR (INN)' },
              { name: 'swift', type: 'text', label: 'SWIFT / BIC' },
              { name: 'cbuCode', type: 'text', label: 'MB kodi (MFO)' },
              { name: 'lei', type: 'text', label: 'LEI' },
            ],
          },
        ],
      },
      {
        name: 'license',
        type: 'group',
        label: 'Litsenziya',
        admin: { description: 'Markaziy bank reyestri yoki boshqa rasmiy manba bo‘yicha.' },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'number', type: 'text', label: 'Raqami' },
              { name: 'issuedAt', type: 'date', label: 'Berilgan sana', admin: dayOnly },
              {
                name: 'status',
                type: 'select',
                label: 'Holati',
                options: [
                  { label: 'Amalda', value: 'active' },
                  { label: 'Chaqirib olingan', value: 'revoked' },
                  { label: 'To‘xtatilgan', value: 'suspended' },
                  { label: 'Noma’lum', value: 'unknown' },
                ],
              },
            ],
          },
          sourceRef(),
        ],
      },
      {
        name: 'regulator',
        type: 'relationship',
        relationTo: 'organizations',
        label: 'Regulyator',
        filterOptions: regulatorsOnly,
        admin: { description: 'Nazorat qiluvchi organ (turi “Regulyator” yoki “Davlat organi” bo‘lgan tashkilot).' },
      },
      {
        name: 'ownership',
        type: 'array',
        label: 'Egalik tuzilmasi',
        labels: { singular: 'Egasi', plural: 'Egalari' },
        admin: { description: 'Sahifada va API’da faqat “Tasdiqlangan” qatorlar ko‘rinadi.' },
        hooks: { afterRead: [publicOwnershipAfterRead] },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'ownerName', type: 'text', label: 'Egasi (matn)', admin: { description: 'Tashkilot bazada bo‘lmasa.' } },
              { name: 'ownerOrganization', type: 'relationship', relationTo: 'organizations', label: 'Egasi (tashkilot)' },
            ],
          },
          {
            type: 'row',
            fields: [
              { name: 'share', type: 'number', label: 'Ulushi, %', min: 0, max: 100, admin: { step: 0.01, description: 'Bilinmasa bo‘sh.' } },
              { name: 'asOf', type: 'date', label: 'Sana holatiga', admin: dayOnly },
              { name: 'verified', type: 'checkbox', label: 'Tasdiqlangan', defaultValue: false },
            ],
          },
          sourceRef(),
        ],
        validate: (rows: unknown) => {
          const bad = (Array.isArray(rows) ? rows : []).findIndex((r) => !(r as { ownerName?: string }).ownerName && !(r as { ownerOrganization?: unknown }).ownerOrganization)
          return bad < 0 ? true : `${bad + 1}-qator: egasini matn yoki tashkilot sifatida kiriting.`
        },
      },
      {
        name: 'relationships',
        type: 'array',
        label: 'Aloqalar',
        labels: { singular: 'Aloqa', plural: 'Aloqalar' },
        admin: { description: 'Boshqa tashkilotlar bilan bog‘liqlik (bosh / sho‘ba / hamkor / operator / regulyator).' },
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'type',
                type: 'select',
                required: true,
                label: 'Turi',
                options: [
                  { label: 'Bosh tashkilot', value: 'parent' },
                  { label: 'Sho‘ba tashkilot', value: 'subsidiary' },
                  { label: 'Hamkor', value: 'partner' },
                  { label: 'Operator', value: 'operator' },
                  { label: 'Nazorat qiladi (regulyator)', value: 'regulated-by' },
                  { label: 'Boshqa', value: 'other' },
                ],
              },
              { name: 'target', type: 'relationship', relationTo: 'organizations', required: true, label: 'Tashkilot' },
              { name: 'since', type: 'date', label: 'Qachondan', admin: dayOnly },
            ],
          },
          sourceRef(),
        ],
      },
      { name: 'sources', type: 'relationship', relationTo: 'sources', hasMany: true, label: 'Manbalar', admin: { description: 'Profil tayanadigan umumiy manbalar (reyestr, rasmiy sayt, hisobot).' } },
    ],
  },
  {
    type: 'collapsible',
    label: 'Bilimlar bazasi: xizmatlar va to‘lov tizimi',
    admin: { initCollapsed: true },
    fields: [
      {
        name: 'services',
        type: 'array',
        localized: true,
        label: 'Xizmatlar',
        labels: { singular: 'Xizmat', plural: 'Xizmatlar' },
        admin: { description: 'Fintex va to‘lov kompaniyalari uchun: asosiy xizmatlar, qisqa.' },
        fields: [{ name: 'value', type: 'text', required: true, label: 'Xizmat' }],
      },
      {
        name: 'paymentSystem',
        type: 'group',
        label: 'To‘lov tizimi',
        admin: { condition: (data) => data?.type === 'payments', description: 'Faqat “To‘lov tizimi” turidagi tashkilotlar uchun.' },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'operator', type: 'relationship', relationTo: 'organizations', label: 'Operator' },
              { name: 'rails', type: 'text', label: 'Infratuzilma (rails)', admin: { description: 'Masalan: karta, QR, hisobdan hisobga.' } },
            ],
          },
          {
            name: 'useCases',
            type: 'array',
            localized: true,
            label: 'Qo‘llanish holatlari',
            fields: [{ name: 'value', type: 'text', required: true, label: 'Holat' }],
          },
          {
            name: 'fees',
            type: 'array',
            label: 'Komissiyalar',
            labels: { singular: 'Komissiya', plural: 'Komissiyalar' },
            fields: [
              { name: 'description', type: 'text', localized: true, required: true, label: 'Tavsif' },
              {
                type: 'row',
                fields: [
                  { name: 'amount', type: 'number', label: 'Miqdori', admin: { description: 'Foiz yoki summa (tavsifda aniqlang).' } },
                  { name: 'currency', type: 'text', label: 'Valyuta / birlik', admin: { description: 'UZS, USD yoki %.' } },
                  { name: 'effectiveFrom', type: 'date', label: 'Amal qilish sanasi', admin: dayOnly },
                ],
              },
              sourceRef(),
            ],
          },
        ],
      },
    ],
  },
]
