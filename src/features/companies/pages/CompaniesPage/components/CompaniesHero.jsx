// Highway freight-truck illustration on the right side of the banner.
function HighwayTruckArt() {
  return (
    <svg
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-full opacity-35 sm:opacity-75 md:w-[68%] lg:w-[62%] lg:opacity-95"
      viewBox="0 0 820 210"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hero-skyFade" x1="0" y1="0" x2="260" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F1F5F9" stopOpacity="1" />
          <stop offset="100%" stopColor="#F1F5F9" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hero-crimsonTrail" x1="160" y1="40" x2="820" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC2626" stopOpacity="0" />
          <stop offset="45%" stopColor="#DC2626" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="hero-blueTrail" x1="220" y1="15" x2="820" y2="95" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="0" />
          <stop offset="50%" stopColor="#2563EB" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.24" />
        </linearGradient>
        <linearGradient id="hero-roadSurface" x1="240" y1="155" x2="820" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.25" />
          <stop offset="50%" stopColor="#94A3B8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id="hero-trailerBody" x1="360" y1="46" x2="555" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="hero-cabBody" x1="550" y1="48" x2="640" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>

      {/* Skyline */}
      <g fill="#CBD5E1" fillOpacity="0.35">
        <rect x="290" y="88" width="22" height="68" rx="2" />
        <rect x="318" y="68" width="28" height="88" rx="2" />
        <rect x="352" y="96" width="18" height="60" rx="2" />
        <rect x="430" y="76" width="26" height="80" rx="2" />
        <rect x="462" y="58" width="32" height="98" rx="2" />
        <rect x="500" y="84" width="24" height="72" rx="2" />
      </g>

      {/* Light trails */}
      <path d="M180 140C340 128 530 70 820 12V68C580 105 380 142 180 148V140Z" fill="url(#hero-crimsonTrail)" />
      <path d="M240 150C420 135 610 88 820 44V82C620 116 430 148 240 154V150Z" fill="url(#hero-blueTrail)" />

      {/* Highway */}
      <path d="M160 156L820 142V210H120L160 156Z" fill="url(#hero-roadSurface)" />
      <path d="M220 176L820 166" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.65" strokeDasharray="18 14" />
      <path d="M180 194L820 188" stroke="#FFFFFF" strokeWidth="2.5" strokeOpacity="0.75" strokeDasharray="26 18" />

      {/* Truck */}
      <g transform="translate(18, 4)">
        <ellipse cx="515" cy="153" rx="145" ry="9" fill="#0F172A" fillOpacity="0.22" />
        <path d="M372 64L552 46V132L372 138V64Z" fill="url(#hero-trailerBody)" stroke="#CBD5E1" strokeWidth="1.2" />
        <path d="M372 118L552 112V118L372 123V118Z" fill="#DC2626" />
        <rect x="385" y="135" width="72" height="7" rx="2" fill="#334155" />
        <circle cx="402" cy="142" r="11" fill="#0F172A" />
        <circle cx="402" cy="142" r="5" fill="#94A3B8" />
        <circle cx="428" cy="141" r="11.5" fill="#0F172A" />
        <circle cx="428" cy="141" r="5.2" fill="#94A3B8" />
        <path d="M554 44H608C617 44 624 50 627 59L638 96C640 102 641 108 641 115V137H554V44Z" fill="url(#hero-cabBody)" stroke="#94A3B8" strokeWidth="1.2" />
        <path d="M554 44H606C612 44 617 47 620 52L554 56V44Z" fill="#DC2626" />
        <path d="M582 62H623L631 92H582V62Z" fill="#0F172A" />
        <path d="M586 65H604L596 89H586V65Z" fill="#38BDF8" fillOpacity="0.22" />
        <path d="M560 64H577V92H560V64Z" fill="#1E293B" />
        <rect x="594" y="100" width="42" height="22" rx="3" fill="#1E293B" />
        <line x1="598" y1="106" x2="632" y2="106" stroke="#64748B" strokeWidth="1.5" />
        <line x1="598" y1="111" x2="632" y2="111" stroke="#DC2626" strokeWidth="2" />
        <line x1="598" y1="116" x2="632" y2="116" stroke="#64748B" strokeWidth="1.5" />
        <path d="M583 116H592V122H583V116Z" fill="#38BDF8" />
        <path d="M636 116H641V122H636V116Z" fill="#F8FAFC" />
        <path d="M578 126H642V138H578V126Z" fill="#334155" />
        <circle cx="534" cy="140" r="13" fill="#0F172A" />
        <circle cx="534" cy="140" r="6" fill="#CBD5E1" />
        <circle cx="592" cy="140" r="13.5" fill="#0F172A" />
        <circle cx="592" cy="140" r="6.2" fill="#CBD5E1" />
      </g>

      {/* Fade on the left so the heading stays readable */}
      <rect x="0" y="0" width="260" height="210" fill="url(#hero-skyFade)" />
    </svg>
  );
}

/** Full-width page banner. Negative margins cancel the shell's <main> padding. */
export function CompaniesHero({ total }) {
  return (
    <section className="relative -mx-4 -mt-8 overflow-hidden border-b border-slate-200/90 bg-[linear-gradient(105deg,#F8FAFC_0%,#EFF6FF_48%,#E2E8F0_100%)] sm:-mx-8">
      <HighwayTruckArt />
      <div className="relative z-10 mx-auto flex max-w-7xl items-center gap-4 px-4 pb-8 pt-7 sm:px-8 sm:pb-9 sm:pt-9">
        <div>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
            Companies
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
            Manage your transport companies and their details
            {typeof total === "number" && total > 0 && (
              <span className="text-slate-400"> · {total} registered</span>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
