type CoupleGlobeProps = { distanceKm: number }

function EarthMap() {
  return (
    <svg viewBox="0 0 720 360" preserveAspectRatio="none" aria-hidden="true">
      <g fill="#9dc7b7" stroke="#d5e9df" strokeWidth="2" strokeLinejoin="round">
        <path d="M58 76 88 52 125 58 146 42 180 53 202 82 190 104 166 108 154 135 128 142 119 169 96 176 80 155 57 151 45 123 56 104Z" />
        <path d="M168 178 194 184 210 211 203 238 218 258 204 287 184 316 170 292 162 261 148 236 151 209Z" />
        <path d="M286 77 312 63 343 70 359 91 349 111 326 114 312 134 289 122 277 99Z" />
        <path d="M325 137 354 125 385 136 400 160 389 187 374 210 364 244 344 273 330 244 321 210 306 183 309 157Z" />
        <path d="M385 83 413 58 454 51 486 61 515 49 551 66 580 57 611 77 645 80 667 104 650 125 623 121 607 144 578 148 556 132 530 145 507 128 480 137 462 120 433 130 412 112 390 112Z" />
        <path d="M484 155 508 151 531 165 542 187 529 210 509 205 492 186Z" />
        <path d="M594 211 618 207 638 220 630 243 607 246 591 230Z" />
        <path d="M252 43 264 32 280 37 276 51 260 55Z" />
      </g>
      <g fill="#f4f1e7" stroke="#4e817d" strokeWidth="3">
        <circle cx="536" cy="136" r="7" />
        <circle cx="434" cy="70" r="7" />
      </g>
      <g fill="#102c3a" fontSize="14" fontWeight="600">
        <text x="548" y="132">
          Kolkata
        </text>
        <text x="446" y="67">
          Moscow
        </text>
      </g>
    </svg>
  )
}

export function CoupleGlobe({ distanceKm }: CoupleGlobeProps) {
  return (
    <div className="relative flex flex-col items-center gap-4 overflow-hidden rounded-2xl border border-muted-teal/15 bg-gradient-to-br from-[#e8f2ef] via-[#f5f3ed] to-[#d7e9e3] px-4 py-6 sm:py-8">
      <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-white/50 blur-3xl" />
      <div
        className="medora-earth-scene"
        role="img"
        aria-label="Decorative rotating 3D globe highlighting Kolkata, India and Moscow, Russia"
      >
        <div className="medora-earth">
          <div className="medora-earth-map-track">
            <EarthMap />
            <EarthMap />
          </div>
          <div className="medora-earth-longitude" />
          <div className="medora-earth-latitude" />
          <div className="medora-earth-light" />
        </div>
      </div>
      <div className="relative flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-clinical-navy">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-muted-teal" /> Kolkata · Ayush
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-clinical-navy" /> Moscow · Pooja
        </span>
      </div>
      <p className="relative text-center text-sm font-medium text-clinical-navy">
        {distanceKm.toLocaleString('en-IN')} km apart · still connected
      </p>
      <p className="relative text-center text-xs text-ink-muted">
        A slowly rotating globe, with both cities marked on the same world.
      </p>
    </div>
  )
}
