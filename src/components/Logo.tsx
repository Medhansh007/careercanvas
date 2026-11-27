import { Link } from 'react-router-dom'
import { cn } from '../lib/utils'

export function Logo({ className, to = '/' }: { className?: string; to?: string }) {
  return (
    <Link to={to} className={cn('group inline-flex items-center gap-2.5', className)} aria-label="CareerCanvas home">
      <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-[11px] bg-ink text-ivory shadow-soft transition-transform duration-300 group-hover:-rotate-3">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
          <path
            d="M6 18V6h5.4a3.1 3.1 0 0 1 0 6.2H8.6"
            stroke="#D6B878"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M11.4 12.2 15.6 18" stroke="#B9D8F0" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="18.2" cy="18.2" r="1.35" fill="#D6B878" />
        </svg>
        <span className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/10 to-white/0 opacity-0 transition group-hover:opacity-100" />
      </span>
      <span className="font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
        Career<span className="text-gold-deep">Canvas</span>
      </span>
    </Link>
  )
}
