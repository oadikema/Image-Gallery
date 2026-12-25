import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, DragEvent } from 'react'

type Photo = { src: string; title: string; accent: string }

const originalPhotos = [
  ['97bcae4cdcf6aff5.png', 'Golden dahlia', '#a26b14'],
  ['d4e2e27af69a7f5f.png', 'Dogs at a doorway', '#646870'],
  ['2f22f56ce4d5ea40.png', 'Red brick building', '#965744'],
  ['gallery-canyon.webp', 'Orange sandstone canyon', '#a44526'],
  ['gallery-fern.webp', 'Green fern fronds', '#366c43'],
  ['gallery-sunset.webp', 'Pink desert sunset', '#a45c73'],
  ['gallery-lavender.webp', 'Lavender fields at dusk', '#64518c'],
  ['gallery-surf.webp', 'Turquoise surf from above', '#167e8c'],
  ['gallery-maple.webp', 'Red maple leaves', '#a23f3d'],
  ['gallery-alpine.webp', 'Mountain reflected in a lake', '#396987'],
  ['gallery-succulent.webp', 'Olive-green succulent', '#66713a'],
  ['gallery-meadow.webp', 'Sunlit meadow', '#95752b'],
  ['gallery-tiles.webp', 'Cobalt-blue tiled building', '#3559a2'],
  ['ff12570c06646a78.png', 'Shadows on a sunlit wall', '#526a86'],
  ['cc8d44d31261553a.png', 'Frost on a green leaf', '#6d7d4e'],
].map(([file, title, accent]): Photo => ({ src: `/assets/${file}`, title, accent }))

const tidalPhotos = [
  ['shore', 'Turquoise surf on a sandy shore', '#157c82'],
  ['dusk', 'Sea stacks at violet dusk', '#765782'],
  ['cliffs', 'Rust-colored cliffs above the sea', '#a85a35'],
  ['tidepool', 'Emerald tide pool', '#406c4d'],
  ['dunes', 'Coastal dunes at sunset', '#967126'],
  ['lighthouse', 'Red lighthouse on a rocky point', '#9f4241'],
  ['cove', 'Fog over a coastal cove', '#3c6874'],
  ['shell', 'Pearlescent pink seashell', '#92606b'],
].map(([file, title, accent]): Photo => ({ src: `/assets/tidal-${file}.webp`, title, accent }))

const albums = {
  'everyday-colors': {
    name: 'Everyday Colors',
    description: 'Small details, unexpected colors, and familiar places.',
    photos: originalPhotos,
    covers: [14, 0, 1],
    tint: '#e3aa4d',
    background: '#a26b14',
    track: '#6C4F1B',
    thumb: '#CEB284',
  },
  'tidal-light': {
    name: 'Tidal Light',
    description: 'Cliffs, quiet coves, and the changing colors of the coast.',
    photos: tidalPhotos,
    covers: [1, 0, 2],
    tint: '#a8dbd5',
    background: '#157c82',
    track: '#09535c',
    thumb: '#9ae2de',
  },
}

type AlbumId = keyof typeof albums
type GalleryState = { photos: Photo[]; index: number; initial: boolean; notice: string }
const albumIds = Object.keys(albums) as AlbumId[]

function albumFromHash(): AlbumId | null {
  const slug = window.location.hash.slice(1)
  return albumIds.find((id) => id === slug) ?? null
}

const slots = [
  { x: -24.12, y: 2.8, angle: -18, depth: 1 },
  { x: -11.04, y: -3.63, angle: -9, depth: 2 },
  { x: 1.98, y: -8.61, angle: 0, depth: 3 },
  { x: 13.41, y: -3.63, angle: 9, depth: 2 },
  { x: 24.08, y: 2.8, angle: 18, depth: 1 },
]

function PhotoImage({ photo, fullscreen = false }: { photo: Photo; fullscreen?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span className="grid size-full min-h-44 place-content-center bg-neutral-900 p-4 text-center text-sm text-white">
        {photo.title} — image unavailable
      </span>
    )
  }
  return (
    <img
      src={photo.src}
      alt={photo.title}
      draggable={false}
      onError={() => setFailed(true)}
      className={fullscreen
        ? 'block max-h-dvh max-w-full object-contain'
        : 'pointer-events-none absolute inset-0 size-full object-cover'}
    />
  )
}

async function readPhoto(file: File): Promise<Photo | null> {
  if (!file.type.startsWith('image/')) return null
  const src = URL.createObjectURL(file)
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(src)
    return null
  }

  let accent = '#2d97d9'
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 24
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context) {
      context.drawImage(image, 0, 0, 24, 24)
      const { data } = context.getImageData(0, 0, 24, 24)
      const buckets = Array.from({ length: 12 }, () => 0)
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, alpha] = data.subarray(i, i + 4)
        const high = Math.max(r, g, b)
        const low = Math.min(r, g, b)
        const delta = high - low
        if (alpha < 128 || delta < 24 || high < 48) continue
        const hue = high === r ? (g - b) / delta : high === g ? 2 + (b - r) / delta : 4 + (r - g) / delta
        buckets[Math.floor((hue * 60 + 375) % 360 / 30)] += delta
      }
      const peak = buckets.indexOf(Math.max(...buckets))
      accent = buckets[peak] ? `hsl(${peak * 30} 48% 40%)` : '#626871'
    }
  } catch {
    // Decoded images can still be shown when pixel sampling is unavailable.
  }
  return { src, title: file.name.replace(/\.[^.]+$/, '') || 'Added photo', accent }
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={`size-5 ${back ? 'rotate-180' : ''}`}>
      <path d="M4 12h15m-6-6 6 6-6 6" />
    </svg>
  )
}

function AlbumPicker({ galleries }: { galleries: Record<AlbumId, GalleryState> }) {
  return (
    <main className="min-h-dvh bg-[#eff8fc] px-5 text-[#102b42] sm:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex min-h-18 items-center gap-3 border-b border-[#c8dce8]">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-[#102b42] text-[#a9e3fa]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <rect x="5" y="7" width="15" height="13" rx="2" />
              <path d="M4 16H3V6a2 2 0 0 1 2-2h11m-9 13 4-4 3 3 2-2 2 2" />
              <circle cx="15.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span className="text-sm font-extrabold tracking-wide">Photo Gallery</span>
        </header>

        <div className="pt-10 pb-8 sm:pt-12 sm:pb-10">
          <h1 data-page-heading tabIndex={-1} className="w-fit font-editorial text-[clamp(2.65rem,8vw,5rem)] leading-[1.04] tracking-[-0.055em] focus:outline-none">Photo albums</h1>
          <p className="mt-4 text-base font-medium text-[#3d5c71]">Pick an album to browse its photos.</p>
        </div>

        <ul className="grid gap-6 pb-12 sm:grid-cols-2">
          {albumIds.map((id) => {
            const album = albums[id]
            return (
              <li key={id} className="min-w-0">
                <a href={`#${id}`} className="group block h-full rounded-[1.65rem] border border-[#c8dce8] bg-white p-2.5 transition-shadow hover:shadow-[0_12px_30px_#143b581c] focus-visible:outline-3 focus-visible:outline-offset-4" aria-label={`Open ${album.name}, ${galleries[id].photos.length} photos`}>
                  <div aria-hidden="true" className="relative isolate aspect-[1.72] overflow-hidden rounded-[1.15rem]" style={{ backgroundColor: album.tint }}>
                    <span className="absolute top-3 left-3 z-10 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold">{galleries[id].photos.length} photos</span>
                    {album.covers.map((photoIndex, position) => (
                      <div
                        key={photoIndex}
                        className={`absolute aspect-[.8] w-[33%] overflow-hidden rounded-[8%] bg-[#102b42] shadow-[0_7px_18px_#102b4245] transition-transform duration-300 ${[
                          'top-[24%] left-[18%] -rotate-13 group-hover:-translate-x-2 group-hover:-rotate-16',
                          'top-[10%] left-[34%] z-2 -rotate-3 group-hover:-translate-y-1',
                          'top-[24%] left-[51%] rotate-13 group-hover:translate-x-2 group-hover:rotate-16',
                        ][position]}`}
                      >
                        <PhotoImage photo={album.photos[photoIndex]} />
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3 pt-4 pb-3">
                    <div>
                      <h2 className="font-editorial text-[clamp(1.5rem,3.3vw,2rem)] leading-tight tracking-tight">{album.name}</h2>
                      <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3d5c71]">{album.description}</p>
                    </div>
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e7f4fc] transition-colors group-hover:bg-[#102b42] group-hover:text-white"><Arrow /></span>
                  </div>
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </main>
  )
}

export default function App() {
  const [activeAlbum, setActiveAlbum] = useState(albumFromHash)
  const [galleries, setGalleries] = useState<Record<AlbumId, GalleryState>>(() => ({
    'everyday-colors': { photos: albums['everyday-colors'].photos, index: 0, initial: true, notice: '' },
    'tidal-light': { photos: albums['tidal-light'].photos, index: 0, initial: true, notice: '' },
  }))
  const frame = useRef<HTMLDivElement>(null)
  const shouldFocus = useRef(false)
  const urls = useRef(new Set<string>())

  useEffect(() => {
    function navigate() {
      shouldFocus.current = true
      setActiveAlbum(albumFromHash())
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    if (shouldFocus.current) {
      frame.current?.querySelector<HTMLElement>('[data-page-heading]')?.focus()
      shouldFocus.current = false
    }
  }, [activeAlbum])

  useEffect(() => {
    const ownedUrls = urls.current
    return () => ownedUrls.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  function update(id: AlbumId, change: (previous: GalleryState) => GalleryState) {
    setGalleries((previous) => ({ ...previous, [id]: change(previous[id]) }))
  }

  return (
    <div ref={frame} className="font-album">
      {activeAlbum
        ? <Gallery key={activeAlbum} album={albums[activeAlbum]} gallery={galleries[activeAlbum]} setGallery={(change) => update(activeAlbum, change)} rememberUrl={(url) => urls.current.add(url)} />
        : <AlbumPicker galleries={galleries} />}
    </div>
  )
}

function Gallery({ album, gallery, setGallery, rememberUrl }: {
  album: (typeof albums)[AlbumId]
  gallery: GalleryState
  setGallery: (change: (previous: GalleryState) => GalleryState) => void
  rememberUrl: (url: string) => void
}) {
  const [dropActive, setDropActive] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const dragDepth = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const { photos, index, initial, notice } = gallery
  const current = photos[index]
  const background = initial ? album.background : current.accent

  function select(next: number) {
    setGallery((previous) => next === previous.index ? previous : { ...previous, index: next, initial: false })
  }

  async function addPhotos(files: File[]) {
    if (!files.length) return
    const results = await Promise.all(files.map(readPhoto))
    const added = results.filter((photo): photo is Photo => photo !== null)
    if (!added.length) {
      setGallery((previous) => ({ ...previous, notice: 'No photos were added. Choose a supported image file.' }))
      return
    }
    added.forEach((photo) => rememberUrl(photo.src))
    dialog.current?.close()
    setGallery((previous) => ({
      photos: [...previous.photos, ...added],
      index: previous.photos.length,
      initial: false,
      notice: `${added.length} ${added.length === 1 ? 'photo' : 'photos'} added for this session.${added.length < files.length ? ' Some files could not be opened.' : ''}`,
    }))
  }

  function containsFiles(event: DragEvent) {
    return Array.from(event.dataTransfer.types).includes('Files')
  }

  return (
    <main
      aria-labelledby="album-title"
      className="relative grid min-h-dvh place-items-center overflow-clip transition-colors duration-500 max-sm:py-20"
      style={{
        backgroundColor: background,
        '--track-color': initial ? album.track : `color-mix(in srgb, ${background} 65%, #071d2a)`,
        '--thumb-color': initial ? album.thumb : `color-mix(in srgb, ${background} 52%, white)`,
      } as CSSProperties}
      onDragEnter={(event) => {
        if (!containsFiles(event)) return
        event.preventDefault()
        dragDepth.current += 1
        setDropActive(true)
      }}
      onDragOver={(event) => {
        if (!containsFiles(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDropActive(false)
      }}
      onDrop={(event) => {
        if (!containsFiles(event)) return
        event.preventDefault()
        dragDepth.current = 0
        setDropActive(false)
        void addPhotos(Array.from(event.dataTransfer.files))
      }}
    >
      <header className="absolute inset-x-0 top-0 z-5 flex items-center justify-between gap-3 p-4 text-white">
        <a href="#" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-slate-950 px-4 text-sm font-bold hover:bg-[#17344a] focus-visible:outline-white">
          <Arrow back /> All albums
        </a>
        <h1 id="album-title" data-page-heading tabIndex={-1} className="rounded-full bg-slate-950 px-4 py-2.5 text-center text-sm font-bold focus:outline-none">{album.name}</h1>
      </header>
      <section aria-label="Photo deck" className="@container relative aspect-[1440/1025] w-full max-w-[calc(100dvh*1.405)] max-sm:aspect-[1/1.04]">
        {photos.map((photo, photoIndex) => {
          const half = Math.floor(photos.length / 2)
          const offset = (photoIndex - index + half + photos.length) % photos.length - half
          const visible = Math.abs(offset) <= 2
          const slot = slots[Math.max(0, Math.min(4, offset + 2))]
          const selected = offset === 0
          return (
            <button
              key={photo.src}
              type="button"
              aria-label={selected ? `View ${photo.title} fullscreen` : `Select ${photo.title}`}
              aria-hidden={!visible || undefined}
              tabIndex={visible ? 0 : -1}
              onClick={() => {
                if (selected) {
                  dialog.current?.showModal()
                  setExpanded(true)
                } else {
                  select(photoIndex)
                }
              }}
              style={{ '--x': `${slot.x}cqw`, '--y': `${slot.y}cqw`, '--angle': `${slot.angle}deg`, zIndex: slot.depth } as CSSProperties}
              className={`absolute top-[calc(50%+var(--y))] left-[calc(50%+var(--x))] -translate-1/2 rotate-(--angle) overflow-hidden rounded-[2.778cqw] bg-neutral-800 text-white shadow-[0_0.486cqw_1.111cqw_#0004] transition-[top,left,rotate,width,height,opacity] duration-500 ease-[cubic-bezier(.2,.75,.25,1)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white max-sm:top-[calc(46%+var(--y))] max-sm:left-[calc(50%+var(--x)*.85)] max-sm:rounded-[4cqw] ${selected ? 'h-[42.083cqw] w-[32.153cqw] cursor-zoom-in max-sm:h-[59cqw] max-sm:w-[45cqw]' : 'h-[37.986cqw] w-[30.694cqw] cursor-pointer max-sm:h-[52cqw] max-sm:w-[42cqw]'} ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
            >
              <PhotoImage photo={photo} />
            </button>
          )
        })}

        <div className="absolute top-[92%] left-1/2 z-4 flex h-[max(44px,3.333cqw)] w-1/3 -translate-1/2 items-center max-sm:top-[89%] max-sm:w-[58%]">
          <div
            className="pointer-events-none absolute inset-x-0 h-[max(24px,3.333cqw)] rounded-full bg-(--track-color)"
          />
          <input
            type="range"
            min={0}
            max={photos.length - 1}
            step={1}
            value={index}
            onChange={(event) => select(Number(event.currentTarget.value))}
            aria-label="Navigate photos"
            aria-valuetext={`${index + 1} of ${photos.length}: ${current.title}`}
            className="relative h-full w-full cursor-grab touch-none appearance-none rounded-full bg-transparent text-white active:cursor-grabbing focus-visible:outline-3 focus-visible:outline-offset-4 [&::-moz-range-thumb]:h-[max(24px,3.333cqw)] [&::-moz-range-thumb]:w-[26.0417%] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-(--thumb-color) [&::-webkit-slider-thumb]:h-[max(24px,3.333cqw)] [&::-webkit-slider-thumb]:w-[26.0417%] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-(--thumb-color)"
          />
        </div>
      </section>

      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          void addPhotos(Array.from(event.currentTarget.files ?? []))
          event.currentTarget.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        className="absolute right-4 bottom-4 z-5 min-h-11 cursor-pointer rounded-full bg-slate-950 px-4 text-sm font-bold text-white hover:bg-[#17344a]"
      >
        Add photos
      </button>
      <p role="status" className={notice ? 'absolute bottom-4 left-4 z-5 max-w-[calc(100%-9rem)] rounded-xl bg-slate-950 px-4 py-2 text-sm text-white' : 'sr-only'}>{notice}</p>

      {dropActive && (
        <div className="pointer-events-none absolute inset-3 z-10 grid place-items-center rounded-3xl border-2 border-dashed border-white bg-slate-950/65">
          <div className="rounded-2xl bg-slate-950 px-6 py-4 text-center text-white">
            <p className="text-lg font-semibold">Drop photos to add them</p>
            <p className="mt-1 text-sm">Photos stay in this session only.</p>
          </div>
        </div>
      )}

      <dialog
        ref={dialog}
        aria-label={`Fullscreen photo: ${current.title}`}
        onClose={() => setExpanded(false)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-neutral-950 text-white backdrop:bg-neutral-950"
      >
        <button
          type="button"
          aria-label="Close fullscreen photo"
          onClick={() => dialog.current?.close()}
          className="grid size-full cursor-zoom-out place-items-center focus-visible:-outline-offset-4"
        >
          {expanded && <PhotoImage key={current.src} photo={current} fullscreen />}
          <span aria-hidden="true" className="pointer-events-none absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-neutral-950/90 text-2xl">×</span>
        </button>
      </dialog>
    </main>
  )
}
