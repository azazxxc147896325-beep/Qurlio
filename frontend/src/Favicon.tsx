import { useEffect, useRef } from 'react'
import { faviconInfo, faviconDomain } from './faviconDomain'
import { loadIcon } from './faviconCache'

const visible = new WeakMap<Element, (intersects:boolean) => void>()
let observer: IntersectionObserver | undefined

function observe(element: Element, show: () => void) {
  if (!('IntersectionObserver' in window)) return
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      visible.get(entry.target)?.(entry.intersectionRatio >= 0.001)
    }
  }, {threshold:0.001})
  let timer: number | undefined
  visible.set(element, intersects => {
    clearTimeout(timer)
    if (intersects) timer = window.setTimeout(() => {
      observer?.unobserve(element)
      visible.delete(element)
      show()
    }, 120)
  })
  observer.observe(element)
  return () => {
    clearTimeout(timer)
    observer?.unobserve(element)
    visible.delete(element)
  }
}

export function Favicon({url,size}: {url:string, size:24|28|32}) {
  const {host,initial,color} = faviconInfo(url)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !host) return
    let active = true
    const stop = observe(canvas, async () => {
      try {
        const domain = await faviconDomain(host)
        if (!active || !domain) return
        const image = await loadIcon(domain)
        const context = canvas.getContext('2d')
        if (!active || !image || !context) return
        context.drawImage(image,0,0,32,32)
        canvas.style.opacity = '1'
      } catch { /* Keep the initial when the suffix list or image is unavailable. */ }
    })
    return () => {
      active = false
      stop?.()
    }
  }, [host])
  return <span aria-hidden="true" className="relative grid shrink-0 place-items-center overflow-hidden rounded-lg text-sm font-semibold text-slate-800"
    style={{width:size,height:size,backgroundColor:color}}>
    {initial}
    <canvas key={host} ref={ref} width={32} height={32} className="absolute inset-0 size-full bg-white p-0.5 opacity-0"/>
  </span>
}
