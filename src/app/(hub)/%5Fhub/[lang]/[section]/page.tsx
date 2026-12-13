import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { HubAbout, HubDatasets, HubIslamic, HubOrgs, HubQuestions, HubRegulations, HubResearch, HubSearch, HubStatistics } from '@/components/hub/HubSections'
import { getHubDictionary } from '@/lib/dict-hub'
import { isHubSection, isOrgSection } from '@/lib/hub'
import { hubDatasets, hubIslamic, hubOrgs, hubQuestions, hubRegulations, hubResearch, sectionStat } from '@/lib/hub-data'
import { hubMetadata } from '@/lib/hub-seo'
import { isLocale } from '@/lib/i18n'
import { DOC_STATUSES, DOC_TYPES } from '@/lib/regulations'
import { search } from '@/lib/public-api/data'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ lang: string; section: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, section } = await params
  if (!isLocale(lang) || !isHubSection(section) || section === 'glossary') return {}
  return hubMetadata(lang, section)
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 200) ?? ''

/** “Bugun” (sinov muhitida PULS_TODAY) — hujjat kuchini hisoblash uchun. */
const today = () => (process.env.PULS_TODAY ? new Date(`${process.env.PULS_TODAY}T12:00:00+05:00`) : new Date())

export default async function HubSectionPage({ params, searchParams }: Props) {
  const { lang: locale, section } = await params
  if (!isLocale(locale) || !isHubSection(section) || section === 'glossary') notFound()
  const h = getHubDictionary(locale)
  const sp = await searchParams

  if (isOrgSection(section)) {
    const [orgs, stat] = await Promise.all([hubOrgs(locale, section), sectionStat(locale, section)])
    return <HubOrgs locale={locale} h={h} section={section} orgs={orgs} stat={stat} />
  }
  switch (section) {
    case 'datasets':
    case 'statistics': {
      const [datasets, stat] = await Promise.all([hubDatasets(locale), sectionStat(locale, section)])
      return section === 'datasets' ? <HubDatasets locale={locale} h={h} datasets={datasets} stat={stat} /> : <HubStatistics locale={locale} h={h} datasets={datasets} stat={stat} />
    }
    case 'regulations': {
      const type = one(sp.type)
      const status = one(sp.status)
      const filter = { type: (DOC_TYPES as readonly string[]).includes(type) ? type : '', status: (DOC_STATUSES as readonly string[]).includes(status) ? status : '' }
      const [regs, stat] = await Promise.all([hubRegulations(locale, { docType: filter.type || null, status: filter.status || null, issuer: null }), sectionStat(locale, section)])
      return <HubRegulations locale={locale} h={h} regs={regs} stat={stat} filter={filter} now={today()} />
    }
    case 'islamic-finance': {
      const [data, stat] = await Promise.all([hubIslamic(locale), sectionStat(locale, section)])
      return <HubIslamic locale={locale} h={h} data={data} stat={stat} now={today()} />
    }
    case 'research': {
      const [articles, stat] = await Promise.all([hubResearch(locale), sectionStat(locale, section)])
      return <HubResearch locale={locale} h={h} articles={articles} stat={stat} />
    }
    case 'questions': {
      const [articles, stat] = await Promise.all([hubQuestions(locale), sectionStat(locale, section)])
      return <HubQuestions locale={locale} h={h} articles={articles} stat={stat} />
    }
    case 'search': {
      const q = one(sp.q)
      const results = q ? await search(locale, q, null) : null
      return <HubSearch locale={locale} h={h} q={q} results={results} typeLabels={h.resultTypes} />
    }
    case 'about':
      return <HubAbout locale={locale} h={h} />
  }
  notFound()
}
