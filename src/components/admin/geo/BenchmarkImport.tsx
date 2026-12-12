'use client'

import { useConfig, useDocumentInfo } from '@payloadcms/ui'
import { useState } from 'react'

type Issue = { line: number; code: string; message: string; value?: string }
type Result = { ok: boolean; created?: number; updated?: number; report?: { rowCount: number; errors: Issue[] }; error?: string }

const box: React.CSSProperties = { border: '1px solid var(--theme-elevation-150)', borderRadius: 4, padding: 12, marginBottom: 16 }
const MAX_BYTES = 5 * 1024 * 1024

/** CSV yuklash kartasi (DatasetImport uslubida): matn yoki fayl → tekshiruv → hammasi yoki hech narsa. */
function ImportCard({ endpoint, columns, placeholder, hint, onDone }: { endpoint: string; columns: string; placeholder: string; hint: string; onDone?: () => void }) {
  const [csv, setCsv] = useState('')
  const [filename, setFilename] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  const submit = async () => {
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, filename }),
      })
      const json = (await res.json().catch(() => ({}))) as Result
      setResult(res.ok ? json : { ...json, ok: false, error: json.error ?? (res.status === 403 ? 'Ruxsat yo‘q' : undefined) })
      if (res.ok) onDone?.()
    } catch {
      setResult({ ok: false, error: 'Tarmoq xatosi' })
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_BYTES) {
      setResult({ ok: false, error: 'Fayl 5 MB dan katta' })
      return
    }
    setFilename(file.name)
    setCsv(await file.text())
  }

  return (
    <div style={box}>
      <strong>CSV import</strong>
      <p style={{ fontSize: 12, color: 'var(--theme-elevation-500)', margin: '4px 0 8px' }}>
        Ustunlar: {columns}. {hint} Xato bo‘lsa hech narsa yozilmaydi. Ko‘pi bilan 5 MB.
      </p>
      <input type="file" accept=".csv,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} />
      <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={5} placeholder={placeholder} style={{ width: '100%', marginTop: 8, fontFamily: 'monospace', fontSize: 12 }} />
      <button type="button" className="btn btn--style-primary btn--size-small" disabled={busy || !csv.trim()} onClick={() => void submit()} style={{ marginTop: 8 }}>
        {busy ? 'Tekshirilmoqda…' : 'Tekshirish va import qilish'}
      </button>
      {result && (
        <div role="status" style={{ marginTop: 8, fontSize: 13 }}>
          {result.ok ? (
            <p>
              Import qilindi: yangi {result.created ?? 0}, yangilangan {result.updated ?? 0}. Sahifani yangilang.
            </p>
          ) : (
            <p style={{ color: 'var(--theme-error-500)' }}>{result.error ?? 'Xatolar topildi — hech narsa yozilmadi.'}</p>
          )}
          {result.report && result.report.errors.length > 0 && (
            <ul style={{ paddingLeft: 16 }}>
              {result.report.errors.map((e, i) => (
                <li key={i}>
                  {e.line ? `${e.line}-qator: ` : ''}
                  {e.message}
                  {e.value ? ` — “${e.value}”` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

/** Promptlar ro‘yxati tepasida: registr CSV importi (promptId bo‘yicha upsert). */
export function PromptImport() {
  const { config } = useConfig()
  const api = config.routes?.api ?? '/api'
  return (
    <div className="gutter--left gutter--right" style={{ marginTop: 16 }}>
      <ImportCard
        endpoint={`${api}/benchmark-prompts/import`}
        columns="promptId, locale (uz/ru/en), category, text, intent, entities (slug;…), topics (slug;…), targetUrls (;…), testGroup (control/treatment), status (draft/approved/retired)"
        hint="promptId bo‘yicha yangilanadi. Noma’lum slug — xato."
        placeholder={'promptId,locale,category,text,intent,entities,topics,targetUrls,testGroup,status\nUZ-BANK-001,uz,banks,"Qaysi bank…",taqqoslash,,,,control,draft'}
      />
    </div>
  )
}

/** Run tahrir sahifasi yon paneli: shu run uchun javoblar CSV importi. */
export function RunResponsesImport() {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const api = config.routes?.api ?? '/api'
  const admin = config.routes?.admin ?? '/admin'
  if (!id) return <p style={{ color: 'var(--theme-elevation-500)' }}>Javoblarni import qilish uchun avval o‘tkazishni saqlang.</p>
  return (
    <div className="field-type">
      <ImportCard
        endpoint={`${api}/benchmark-runs/${id}/import`}
        columns="promptId, status (valid/error/refused/no-answer), answeredAt (ISO), brandMentioned (true/false yoki bo‘sh), citations (url;…), responseExcerpt"
        hint="(run, prompt) bo‘yicha yangilanadi; bir xil URL’ning tekshiruv bahosi saqlanadi."
        placeholder={'promptId,status,answeredAt,brandMentioned,citations,responseExcerpt\nUZ-BANK-001,valid,2026-12-12,,https://pulsnotes.uz/uz/…,"…"'}
      />
      <a href={`${admin}/collections/benchmark-responses?where[run][equals]=${id}`} style={{ fontSize: 13 }}>
        Shu o‘tkazish javoblari →
      </a>
    </div>
  )
}
