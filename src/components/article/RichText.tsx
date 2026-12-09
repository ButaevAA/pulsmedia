import { Fragment, type ReactNode } from 'react'

/** Lexical JSON → V26 maqola matni (<p>, sarlavhalar, ro‘yxatlar, iqtibos, havolalar). */
type Node = {
  type: string
  tag?: string
  listType?: string
  text?: string
  format?: number | string
  children?: Node[]
  fields?: { url?: string; newTab?: boolean; linkType?: string; doc?: unknown }
  url?: string
}

const IS_BOLD = 1
const IS_ITALIC = 2
const IS_STRIKE = 4
const IS_UNDERLINE = 8
const IS_CODE = 16

function text(node: Node, key: number): ReactNode {
  let out: ReactNode = node.text ?? ''
  const f = typeof node.format === 'number' ? node.format : 0
  if (f & IS_CODE) out = <code>{out}</code>
  if (f & IS_BOLD) out = <strong>{out}</strong>
  if (f & IS_ITALIC) out = <em>{out}</em>
  if (f & IS_UNDERLINE) out = <u>{out}</u>
  if (f & IS_STRIKE) out = <s>{out}</s>
  return <Fragment key={key}>{out}</Fragment>
}

function isExternal(url: string) {
  return /^https?:\/\//i.test(url)
}

export function renderNodes(nodes: Node[] | undefined): ReactNode[] {
  return (nodes ?? []).map((node, i) => {
    switch (node.type) {
      case 'text':
        return typeof node.format === 'number' && node.format ? text(node, i) : node.text
      case 'linebreak':
        return <br key={i} />
      case 'paragraph':
        return <p key={i}>{renderNodes(node.children)}</p>
      case 'heading': {
        const Tag = (node.tag === 'h3' || node.tag === 'h4' ? node.tag : 'h2') as 'h2' | 'h3' | 'h4'
        return <Tag key={i}>{renderNodes(node.children)}</Tag>
      }
      case 'list': {
        const Tag = node.listType === 'number' ? 'ol' : 'ul'
        return <Tag key={i}>{renderNodes(node.children)}</Tag>
      }
      case 'listitem':
        return <li key={i}>{renderNodes(node.children)}</li>
      case 'quote':
        return <blockquote key={i}>{renderNodes(node.children)}</blockquote>
      case 'link':
      case 'autolink': {
        const url = node.fields?.url ?? node.url ?? '#'
        // V26: manba havolasi — p12-inline-source, yangi oynada.
        return isExternal(url) ? (
          <a key={i} className="p12-inline-source" href={url} target="_blank" rel="noopener noreferrer">
            {renderNodes(node.children)}
          </a>
        ) : (
          <a key={i} href={url}>
            {renderNodes(node.children)}
          </a>
        )
      }
      case 'horizontalrule':
        return <hr key={i} />
      default:
        return node.children ? <Fragment key={i}>{renderNodes(node.children)}</Fragment> : null
    }
  })
}

export function lexicalChildren(value: unknown): Node[] {
  const root = (value as { root?: { children?: Node[] } } | null)?.root
  return root?.children ?? []
}
