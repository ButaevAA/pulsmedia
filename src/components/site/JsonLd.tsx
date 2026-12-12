import { serializeJsonLd } from '@/lib/jsonld'

/** Server HTML’idagi JSON-LD (`<` → <). Ko‘rinmaydi, layoutga ta’sir qilmaydi. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}
