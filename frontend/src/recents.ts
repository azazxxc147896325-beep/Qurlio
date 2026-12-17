const storageKey = 'qurlio-recent-links'
export function recentIds(storage?: Pick<Storage, 'getItem'>): string[] {
  try {
    const ids = JSON.parse((storage ?? localStorage).getItem(storageKey) || '[]')
    if (!Array.isArray(ids)) return []
    const valid = ids.filter(id => typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
    return [...new Set<string>(valid.map(id => id.toLowerCase()))].slice(0,5)
  } catch { return [] }
}

export function remember(id:string, storage?: Pick<Storage, 'getItem' | 'setItem'>) {
  id = id.toLowerCase()
  try { (storage ?? localStorage).setItem(storageKey, JSON.stringify([id, ...recentIds(storage).filter(x=>x!==id)].slice(0,5))) }
  catch { /* Storage may be disabled. */ }
}
