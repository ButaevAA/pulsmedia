/**
 * Public Data API — qo‘lda yozilgan OpenAPI 3.1 hujjati (sof modul). Har marshrut, parametr, sxema va xato shu yerda.
 * Yangi marshrut qo‘shilsa, API_ENDPOINTS va paths’ga ham qo‘shing (unit test tekshiradi).
 */
import { DATASET_FREQUENCIES, DOC_STATUSES, DOC_TYPES, ENTITY_TYPES, SEARCH_TYPES, SECTION_KEYS } from './constants'
import { DEFAULT_LIMIT, MAX_LIMIT, MAX_QUERY_LENGTH } from './params'
import { DEFAULT_RATE_LIMIT } from './rate-limit'

export const API_BASE = '/api/v1/'

/** Marshrutlar ro‘yxati (indeks javobi va OpenAPI uchun). */
export const API_ENDPOINTS = [
  { path: '/api/v1/', summary: 'API index' },
  { path: '/api/v1/openapi.json', summary: 'OpenAPI 3.1 description' },
  { path: '/api/v1/articles/', summary: 'Published articles (newest first)' },
  { path: '/api/v1/articles/{id}/', summary: 'One published article with key points, verified facts and sources' },
  { path: '/api/v1/entities/', summary: 'Organizations (banks, payment systems, fintech, regulators)' },
  { path: '/api/v1/entities/{id}/', summary: 'One organization (numeric id or slug)' },
  { path: '/api/v1/datasets/', summary: 'Open Puls Data datasets (CC BY 4.0)' },
  { path: '/api/v1/datasets/{id}/', summary: 'One dataset (numeric id or slug)' },
  { path: '/api/v1/datasets/{id}/observations/', summary: 'Dataset observations' },
  { path: '/api/v1/regulations/', summary: 'Published regulations and documents' },
  { path: '/api/v1/regulations/{id}/', summary: 'One regulation (numeric id or slug)' },
  { path: '/api/v1/search/', summary: 'Site search' },
] as const

// ——— Yordamchilar ———

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })
const p = (name: string) => ({ $ref: `#/components/parameters/${name}` })
const nullable = (type: string, extra: Record<string, unknown> = {}) => ({ type: [type, 'null'], ...extra })
const str = { type: 'string' }
const int = { type: 'integer' }
const url = { type: 'string', format: 'uri' }
const date = nullable('string', { format: 'date' })
const dateTime = nullable('string', { format: 'date-time' })
const arr = (items: unknown) => ({ type: 'array', items })
const obj = (properties: Record<string, unknown>, required: string[] = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false })

const query = (name: string, schema: unknown, description: string, required = false) => ({ name, in: 'query', required, description, schema })
const pathId = (slug: boolean) => ({
  name: 'id',
  in: 'path',
  required: true,
  description: slug ? 'Stable numeric id or ASCII slug.' : 'Stable numeric id.',
  schema: slug ? { oneOf: [{ type: 'integer', minimum: 1 }, { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }] } : { type: 'integer', minimum: 1 },
})

const errors = (...codes: number[]) =>
  Object.fromEntries(
    codes.map((c) => [
      String(c),
      { $ref: `#/components/responses/${{ 400: 'BadRequest', 404: 'NotFound', 405: 'MethodNotAllowed', 429: 'RateLimited', 500: 'Internal' }[c]}` },
    ]),
  )

const okList = (item: string, description: string) => ({
  description,
  headers: { 'X-RateLimit-Limit': { $ref: '#/components/headers/RateLimitLimit' }, 'X-RateLimit-Remaining': { $ref: '#/components/headers/RateLimitRemaining' } },
  content: { 'application/json': { schema: obj({ data: arr(ref(item)), meta: ref('PageMeta') }) } },
})
const okOne = (schema: unknown, description: string, meta?: unknown) => ({
  description,
  content: { 'application/json': { schema: obj(meta ? { data: schema, meta } : { data: schema }, ['data']) } },
})

const op = (summary: string, operationId: string, parameters: unknown[], ok: unknown, errs: number[], description?: string) => ({
  get: {
    summary,
    operationId,
    ...(description ? { description } : {}),
    parameters,
    responses: { '200': ok, ...errors(...errs, 405, 429, 500) },
  },
  options: { summary: 'CORS preflight', operationId: `${operationId}Options`, responses: { '204': { description: 'CORS headers, no body.' } } },
})

// ——— Sxemalar ———

const entityRef = obj({ id: int, slug: str, name: str, url })
const source = obj({ title: nullable('string'), url, publisher: nullable('string'), date })
const itemBase = (type: string) => ({ id: int, type: { const: type }, lang: ref('Lang'), canonical_url: url, updated_at: dateTime })

const articleSummaryProps = {
  ...itemBase('article'),
  slug: nullable('string'),
  title: str,
  lead: nullable('string'),
  section: { oneOf: [obj({ key: { enum: SECTION_KEYS }, name: str }), { type: 'null' }] },
  format: nullable('string'),
  is_premium: { type: 'boolean' },
  published_at: { ...nullable('string'), description: 'ISO 8601 (+05:00); date-only stories give YYYY-MM-DD.' },
  modified_at: dateTime,
  authors: arr(obj({ name: str, url })),
  topics: arr(obj({ slug: str, name: str, url })),
  entities: arr(entityRef),
  markdown_url: { ...url, description: 'Same URL as canonical_url; request it with `Accept: text/markdown` to get the article as Markdown.' },
}

const entitySummaryProps = {
  ...itemBase('entity'),
  slug: str,
  name: str,
  short_name: nullable('string'),
  entity_type: { enum: ENTITY_TYPES },
  description: nullable('string'),
}

const datasetSummaryProps = {
  ...itemBase('dataset'),
  slug: str,
  title: str,
  description: nullable('string'),
  unit: { ...str, description: 'Explicit unit of every value (e.g. "mlrd so‘m", "%").' },
  currency: { ...nullable('string'), description: 'ISO 4217 code when the unit is monetary, otherwise null.' },
  frequency: { enum: DATASET_FREQUENCIES },
  license: { enum: ['cc-by-4.0'] },
  license_url: url,
}

const regulationSummaryProps = {
  ...itemBase('regulation'),
  slug: str,
  title: str,
  doc_type: { enum: DOC_TYPES },
  status: { enum: DOC_STATUSES },
  legal_force: { enum: ['InForce', 'NotInForce', 'PartiallyInForce', null], description: 'schema.org legislationLegalForce; null when unknown.' },
  issuer: { oneOf: [entityRef, { type: 'null' }] },
  number: nullable('string'),
  adopted_at: date,
  published_at: date,
  effective_at: date,
  expires_at: date,
  source_url: nullable('string', { format: 'uri' }),
}

const schemas = {
  Lang: { type: 'string', enum: ['uz', 'en', 'ru'] },
  PageMeta: obj({ page: int, limit: int, total: int, total_pages: int }),
  Error: obj({ error: obj({ code: { enum: ['bad_request', 'not_found', 'method_not_allowed', 'rate_limited', 'internal'] }, message: str, details: {} }, ['code', 'message']) }),
  EntityRef: entityRef,
  Source: source,
  ArticleSummary: obj(articleSummaryProps),
  Article: obj({
    ...articleSummaryProps,
    key_points: arr(str),
    facts: arr(
      obj({
        label: str,
        value: nullable('number'),
        unit: nullable('string'),
        currency: nullable('string'),
        period: nullable('string'),
        source_url: nullable('string', { format: 'uri' }),
        locator: { ...nullable('string'), description: 'Page, table or clause in the source.' },
      }),
    ),
    sources: arr(source),
    correction: { oneOf: [obj({ text: str, date }), { type: 'null' }] },
  }),
  EntitySummary: obj(entitySummaryProps),
  Entity: obj({
    ...entitySummaryProps,
    legal_name: nullable('string'),
    aliases: arr(str),
    status: nullable('string'),
    country: { ...nullable('string'), description: 'ISO 3166-1 alpha-2.' },
    website: nullable('string'),
    identifiers: obj({ inn: nullable('string'), swift: nullable('string'), cbu_code: nullable('string'), lei: nullable('string') }),
    license: { oneOf: [obj({ number: nullable('string'), issued_at: date, status: nullable('string'), source_url: nullable('string', { format: 'uri' }) }), { type: 'null' }] },
    regulator: { oneOf: [entityRef, { type: 'null' }] },
    ownership: arr(obj({ owner_name: nullable('string'), owner: { oneOf: [entityRef, { type: 'null' }] }, share: nullable('number'), as_of: date, source_url: nullable('string', { format: 'uri' }) })),
    relationships: arr(obj({ type: { enum: ['parent', 'subsidiary', 'partner', 'operator', 'regulated-by', 'other'] }, target: entityRef, since: date, source_url: nullable('string', { format: 'uri' }) })),
    services: arr(str),
    payment_system: {
      oneOf: [
        obj({
          operator: { oneOf: [entityRef, { type: 'null' }] },
          rails: nullable('string'),
          use_cases: arr(str),
          fees: arr(obj({ description: str, amount: nullable('number'), currency: nullable('string'), effective_from: date, source_url: nullable('string', { format: 'uri' }) })),
        }),
        { type: 'null' },
      ],
    },
    sources: arr(source),
  }),
  DatasetSummary: obj(datasetSummaryProps),
  Dataset: obj({
    ...datasetSummaryProps,
    standard: nullable('string'),
    method: nullable('string'),
    coverage: nullable('string'),
    limitations: nullable('string'),
    is_sample: { type: 'boolean' },
    periods: arr(str),
    entities: arr(obj({ slug: str, name: str })),
    current_version: { oneOf: [obj({ id: int, number: nullable('integer'), published_at: dateTime }), { type: 'null' }] },
    sources: arr(obj({ title: str, url: nullable('string', { format: 'uri' }), publisher: nullable('string'), date, status: nullable('string') })),
    csv_url: url,
    json_url: url,
    observations_url: url,
  }),
  Observation: obj({
    entity: obj({ id: int, slug: str, name: str }),
    period: str,
    value: { ...nullable('number'), description: 'null when the value is unknown (never 0).' },
    unit: str,
    currency: nullable('string'),
    source_url: nullable('string', { format: 'uri' }),
    locator: nullable('string'),
    note: nullable('string'),
  }),
  RegulationSummary: obj(regulationSummaryProps),
  Regulation: obj({
    ...regulationSummaryProps,
    summary: nullable('string'),
    sections: arr(obj({ anchor: str, title: str, text: nullable('string') })),
    affected_entities: arr(entityRef),
    source: { oneOf: [source, { type: 'null' }] },
  }),
  SearchResult: obj({ type: { enum: SEARCH_TYPES }, title: str, description: nullable('string'), url, date, entities: arr(str) }),
  Index: obj({ name: str, version: str, docs_url: url, openapi_url: url, rate_limit: obj({ requests: int, window_seconds: int }), endpoints: arr(obj({ path: str, summary: str, url })) }),
}

const errorResponse = (description: string) => ({ description, content: { 'application/json': { schema: ref('Error') } } })

/** OpenAPI 3.1 hujjati. `siteUrl` — server manzili (NEXT_PUBLIC_SITE_URL). */
export function openApiDocument(siteUrl: string) {
  const site = siteUrl.replace(/\/+$/, '')
  return {
    openapi: '3.1.0',
    info: {
      title: 'puls. Public Data API',
      version: '1.0.0',
      description: [
        'Read-only, versioned JSON API for published puls. content: articles, organizations, Puls Data datasets, regulations and search.',
        'Only published data is returned; drafts and editorial data are never exposed. Dataset values are licensed CC BY 4.0 (attribution: puls., with a link to canonical_url).',
        `Quota: ${DEFAULT_RATE_LIMIT} requests per minute per IP (X-RateLimit-* headers; 429 with Retry-After when exceeded). Responses are cached for 60 s (CDN 300 s).`,
        'Dates are ISO 8601 (Asia/Samarkand, +05:00); day dates are YYYY-MM-DD. Every item has a stable numeric id, canonical_url and updated_at. URLs end with a slash.',
        'Breaking changes get a new version prefix (/api/v2/); /api/v1/ only receives additive changes.',
      ].join('\n\n'),
      license: { name: 'CC BY 4.0 (datasets)', url: 'https://creativecommons.org/licenses/by/4.0/' },
    },
    servers: [{ url: site }],
    externalDocs: { description: 'Developer page', url: `${site}/en/api/` },
    paths: {
      '/api/v1/': op('API index', 'getIndex', [], okOne(ref('Index'), 'Name, version, documentation and endpoint list.'), []),
      '/api/v1/openapi.json': op('OpenAPI description', 'getOpenApi', [], { description: 'This document.', content: { 'application/json': { schema: { type: 'object' } } } }, []),
      '/api/v1/articles/': op(
        'List published articles',
        'listArticles',
        [p('lang'), query('section', { enum: SECTION_KEYS }, 'Section key.'), query('topic', str, 'Topic slug.'), query('entity', str, 'Organization slug.'), p('from'), p('to'), p('page'), p('limit')],
        okList('ArticleSummary', 'Article summaries, newest first.'),
        [400],
      ),
      '/api/v1/articles/{id}/': op('Get one article', 'getArticle', [pathId(false), p('lang')], okOne(ref('Article'), 'Article with key points, verified facts, sources and correction.'), [400, 404]),
      '/api/v1/entities/': op(
        'List organizations',
        'listEntities',
        [p('lang'), query('q', { type: 'string', minLength: 1, maxLength: 200 }, 'Name, alias, slug or transliteration (Openbank = Open Bank = Опен Банк); exact match after normalization.'), query('type', { enum: ENTITY_TYPES }, 'Entity type.'), p('page'), p('limit')],
        okList('EntitySummary', 'Organizations by id.'),
        [400],
      ),
      '/api/v1/entities/{id}/': op('Get one organization', 'getEntity', [pathId(true), p('lang')], okOne(ref('Entity'), 'Organization profile (public fields only).'), [400, 404]),
      '/api/v1/datasets/': op('List open datasets', 'listDatasets', [p('lang'), p('page'), p('limit')], okList('DatasetSummary', 'Open-licence datasets in CMS order.'), [400]),
      '/api/v1/datasets/{id}/': op('Get one dataset', 'getDataset', [pathId(true), p('lang')], okOne(ref('Dataset'), 'Dataset metadata, current version and sources.'), [400, 404]),
      '/api/v1/datasets/{id}/observations/': op(
        'List dataset observations',
        'listObservations',
        [
          pathId(true),
          p('lang'),
          { ...query('entity', str, 'Organization slug; repeat the parameter or separate with commas.'), style: 'form', explode: true },
          query('from', str, 'First period (one of the dataset periods).'),
          query('to', str, 'Last period (one of the dataset periods).'),
          p('page'),
          p('limit'),
        ],
        okList('Observation', 'Observations ordered by entity, then period.'),
        [400, 404],
      ),
      '/api/v1/regulations/': op(
        'List regulations',
        'listRegulations',
        [p('lang'), query('doc_type', { enum: DOC_TYPES }, 'Document type.'), query('status', { enum: DOC_STATUSES }, 'Document status.'), query('issuer', str, 'Issuer organization slug.'), p('page'), p('limit')],
        okList('RegulationSummary', 'Published regulations by id.'),
        [400],
      ),
      '/api/v1/regulations/{id}/': op('Get one regulation', 'getRegulation', [pathId(true), p('lang')], okOne(ref('Regulation'), 'Regulation with summary and sections.'), [400, 404]),
      '/api/v1/search/': op(
        'Search',
        'search',
        [p('lang'), query('q', { type: 'string', minLength: 2, maxLength: 200 }, 'Search text.', true), query('type', { enum: SEARCH_TYPES }, 'Result type.'), p('page'), p('limit')],
        okList('SearchResult', 'Matching items.'),
        [400],
      ),
    },
    components: {
      schemas,
      parameters: {
        lang: query('lang', { ...ref('Lang'), default: 'uz' }, 'Content language.'),
        page: query('page', { type: 'integer', minimum: 1, default: 1 }, 'Page number.'),
        limit: query('limit', { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT }, `Items per page (max ${MAX_LIMIT}).`),
        from: query('from', { type: 'string', format: 'date' }, 'Published on or after (YYYY-MM-DD, Asia/Samarkand).'),
        to: query('to', { type: 'string', format: 'date' }, 'Published on or before (YYYY-MM-DD, Asia/Samarkand).'),
      },
      headers: {
        RateLimitLimit: { description: 'Requests allowed per minute.', schema: int },
        RateLimitRemaining: { description: 'Requests left in the current window.', schema: int },
      },
      responses: {
        BadRequest: errorResponse(`Invalid or unknown query parameter, limit > ${MAX_LIMIT}, query string > ${MAX_QUERY_LENGTH} characters, or response too large.`),
        NotFound: errorResponse('No published item with this id.'),
        MethodNotAllowed: errorResponse('Only GET and OPTIONS are allowed.'),
        RateLimited: errorResponse('Quota exceeded; see Retry-After.'),
        Internal: errorResponse('Unexpected server error.'),
      },
    },
  }
}
