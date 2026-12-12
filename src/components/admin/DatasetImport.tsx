'use client'

import { useConfig, useDocumentInfo } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

type Issue = { line: number; code: string; message: string; value?: string }
type Diff = { added: number; changed: number; removed: number; unchanged: number }
type Result = { ok: boolean; version?: number; versionId?: number; diff?: Diff; report?: { rowCount: number; errors: Issue[]; unchanged: number[]; diff: Diff }; error?: string }
type Version = { id: number; version: number; status: 'draft' | 'approved' | 'superseded'; rowCount?: number | null; createdAt: string }

const STATUS: Record<Version['status'], string> = { draft: 'Qoralama', approved: 'Tasdiqlangan', superseded: 'Eskirgan' }
const box: React.CSSProperties = { border: '1px solid var(--theme-elevation-150)', borderRadius: 4, padding: 12, marginBottom: 16 }

/** To‘plam yon paneli: CSV import (matn yoki fayl) → tekshiruv hisoboti; versiyalar ro‘yxati. */
export function DatasetImport() {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const api = config.routes?.api ?? '/api'
  const admin = config.routes?.admin ?? '/admin'
  const [csv, setCsv] = useState('')
  const [filename, setFilename] = useState<string | null>(null)
  const [changeNote, setChangeNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [versions, setVersions] = useState<Version[]>([])

  const loadVersions = useCallback(async () => {
    if (!id) return
    const res = await fetch(`${api}/dataset-versions?where[dataset][equals]=${id}&sort=-version&depth=0&limit=50`, { credentials: 'include' })
    if (res.ok) setVersions(((await res.json()) as { docs: Version[] }).docs)
  }, [api, id])

  useEffect(() => {
    void loadVersions()
  }, [loadVersions])

  if (!id) return <p style={{ color: 'var(--theme-elevation-500)' }}>Import uchun avval to‘plamni saqlang.</p>

  const submit = async () => {
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch(`${api}/datasets/${id}/import`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, filename, changeNote }),
      })
      const json = (await res.json()) as Result
      setResult(res.ok ? json : { ...json, ok: false, error: json.error ?? (res.status === 403 ? 'Ruxsat yo‘q' : undefined) })
      if (res.ok) await loadVersions()
    } catch {
      setResult({ ok: false, error: 'Tarmoq xatosi' })
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setFilename(file.name)
    setCsv(await file.text())
  }

  return (
    <div className="field-type">
      <div style={box}>
        <strong>CSV import</strong>
        <p style={{ fontSize: 12, color: 'var(--theme-elevation-500)', margin: '4px 0 8px' }}>
          Ustunlar: organization (slug), period, value, source_url, locator. Bo‘sh qiymat — noma’lum. Fayl yangi versiyaning to‘liq nusxasi.
        </p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} />
        <textarea
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          rows={6}
          placeholder={'organization,period,value,source_url,locator\nbank-a,2026,6200,https://…,3-bet'}
          style={{ width: '100%', marginTop: 8, fontFamily: 'monospace', fontSize: 12 }}
        />
        <input
          type="text"
          value={changeNote}
          onChange={(e) => setChangeNote(e.target.value)}
          placeholder="O‘zgarish izohi"
          style={{ width: '100%', marginTop: 8 }}
        />
        <button type="button" className="btn btn--style-primary btn--size-small" disabled={busy || !csv.trim()} onClick={() => void submit()} style={{ marginTop: 8 }}>
          {busy ? 'Tekshirilmoqda…' : 'Tekshirish va qoralama versiya yaratish'}
        </button>
        {result && (
          <div role="status" style={{ marginTop: 8, fontSize: 13 }}>
            {result.ok ? (
              <p>
                Versiya {result.version} (qoralama) yaratildi.{' '}
                <a href={`${admin}/collections/dataset-versions/${result.versionId}`}>Ochish va tasdiqlash</a>
              </p>
            ) : (
              <p style={{ color: 'var(--theme-error-500)' }}>{result.error ?? 'Xatolar topildi — hech narsa yozilmadi.'}</p>
            )}
            {result.report && (
              <>
                <p>
                  Qatorlar: {result.report.rowCount} · qo‘shilgan {result.report.diff.added} · o‘zgargan {result.report.diff.changed} · olib tashlangan{' '}
                  {result.report.diff.removed} · o‘zgarmagan {result.report.diff.unchanged}
                </p>
                {result.report.errors.length > 0 && (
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
                {result.report.unchanged.length > 0 && <p>Joriy versiya bilan bir xil qatorlar: {result.report.unchanged.join(', ')}</p>}
              </>
            )}
          </div>
        )}
      </div>
      <div style={box}>
        <strong>Versiyalar</strong>
        {versions.length === 0 ? (
          <p style={{ fontSize: 12 }}>Hali versiya yo‘q.</p>
        ) : (
          <ul style={{ paddingLeft: 16, fontSize: 13 }}>
            {versions.map((v) => (
              <li key={v.id}>
                <a href={`${admin}/collections/dataset-versions/${v.id}`}>v{v.version}</a> — {STATUS[v.status]}
                {v.rowCount != null ? ` · ${v.rowCount} qator` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
