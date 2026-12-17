import { useEffect, useRef, useState } from 'react'
import { api, type Page } from './api'

type Options = {
  query: string, page: number, size: number, sort?: string,
  revision: number, recent?: string, enabled?: boolean, append?: boolean
}

export function usePage({query, page, size, sort='newest', revision, recent='', enabled=true, append=false}: Options) {
  const q = query.trim()
  const params = new URLSearchParams({q, sort, size:String(size)})
  if (recent && !q) params.set('recent',recent)
  const base = params.toString()
  const key = base + ':' + revision
  const [result, setResult] = useState<{key:string, page:number, data?:Page, failed?:boolean}>()
  const last = useRef('')
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const delay = last.current !== q ? 300 : 0
    const timer = setTimeout(async () => {
      last.current = q
      try {
        const data = await api<Page>('?' + base + '&page=' + page, {signal:controller.signal})
        if (controller.signal.aborted) return
        setResult(prev => {
          if (append && page > 1 && prev?.key === key && prev.data && prev.page === page-1) {
            const links = new Map([...prev.data.items, ...data.items].map(link => [link.id, link]))
            return {key,page,data:{...data, items:[...links.values()]}}
          }
          return {key,page,data}
        })
      } catch {
        if (!controller.signal.aborted) setResult({key,page,failed:true})
      }
    }, delay)
    return () => {clearTimeout(timer); controller.abort()}
  }, [base, key, page, q, enabled, append])
  const current = result?.key === key && result.page === page
  const data = current || (append && result?.key === key && result.page < page) ? result?.data : undefined
  return {data, loading: !current, error: current && result?.failed}
}
