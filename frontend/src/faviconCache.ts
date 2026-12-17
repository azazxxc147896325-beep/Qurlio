export function iconCache<T>(load: (domain: string) => Promise<T>) {
  const entries = new Map<string,Promise<T | undefined>>()
  return (domain: string) => {
    let result = entries.get(domain)
    if (!result) {
      result = load(domain).catch(() => undefined)
      entries.set(domain, result)
    }
    return result
  }
}

export const loadIcon = iconCache(domain => new Promise<HTMLImageElement>((resolve,reject) => {
  const image = new Image(32,32)
  image.referrerPolicy = 'no-referrer'
  image.decoding = 'async'
  image.fetchPriority = 'low'
  const timeout = setTimeout(() => { image.removeAttribute('src'); reject() }, 8000)
  image.onload = () => { clearTimeout(timeout); resolve(image) }
  image.onerror = () => { clearTimeout(timeout); reject() }
  image.src = 'https://icons.bitwarden.net/' + domain + '/icon.png'
}))
