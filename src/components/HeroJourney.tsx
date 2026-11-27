import { useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, useSpring } from 'framer-motion'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { cn } from '../lib/utils'

type Node = {
  id: string
  label: string
  x: number
  y: number
  title: string
  detail: string
  skills: string[]
  align: 'center' | 'left' | 'right'
}

const WIDTH = 520
const HEIGHT = 560

const NODES: Node[] = [
  {
    id: 'foundations',
    label: 'Foundations',
    x: 58,
    y: 494,
    title: 'Foundations',
    detail: 'Map what you already know and close the basics without wasting months.',
    skills: ['HTML & CSS', 'JavaScript', 'Git'],
    align: 'center',
  },
  {
    id: 'core',
    label: 'Core skills',
    x: 156,
    y: 392,
    title: 'Core technical skills',
    detail: 'Pick the stack your target role actually hires for, then build with it weekly.',
    skills: ['React', 'APIs', 'SQL'],
    align: 'left',
  },
  {
    id: 'projects',
    label: 'Projects',
    x: 256,
    y: 320,
    title: 'Practical projects',
    detail: 'Two thoughtful projects beat ten tutorials. Each one proves a specific skill.',
    skills: ['Architecture', 'Testing', 'Deployment'],
    align: 'right',
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    x: 348,
    y: 226,
    title: 'Portfolio & visibility',
    detail: 'Write the story: the problem, your decisions, the measurable result.',
    skills: ['Case studies', 'Writing', 'LinkedIn'],
    align: 'left',
  },
  {
    id: 'offer',
    label: 'Offer',
    x: 442,
    y: 108,
    title: 'Interview & offer',
    detail: 'Rehearse project stories, close skill gaps with mock interviews, apply with intent.',
    skills: ['Mock interviews', 'System design', 'Negotiation'],
    align: 'right',
  },
]

const PATH = `M ${NODES[0].x} ${NODES[0].y}
  C 96 442, 118 414, ${NODES[1].x} ${NODES[1].y}
  C 198 366, 216 346, ${NODES[2].x} ${NODES[2].y}
  C 300 288, 306 258, ${NODES[3].x} ${NODES[3].y}
  C 392 196, 410 152, ${NODES[4].x} ${NODES[4].y}`

const FLOATING = [
  { label: 'React', top: '4%', left: '2%', delay: 0 },
  { label: 'SQL', top: '30%', left: '-3%', delay: 1.4 },
  { label: 'Figma', top: '62%', left: '4%', delay: 2.6 },
  { label: 'Python', top: '16%', left: '68%', delay: 0.8 },
  { label: 'Portfolio', top: '47%', left: '73%', delay: 2 },
]

export function HeroJourney() {
  const reduce = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })

  const parallaxX = useSpring(0, { stiffness: 60, damping: 18 })
  const parallaxY = useSpring(0, { stiffness: 60, damping: 18 })

  function handlePointer(event: React.PointerEvent<HTMLDivElement>) {
    if (reduce || event.pointerType === 'touch') return
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    setPointer({ x, y })
    parallaxX.set(x * 12)
    parallaxY.set(y * 12)
  }

  function resetPointer() {
    setPointer({ x: 0, y: 0 })
    parallaxX.set(0)
    parallaxY.set(0)
  }

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        onPointerMove={handlePointer}
        onPointerLeave={resetPointer}
        className="relative mx-auto aspect-[13/14] w-full max-w-[540px]"
      >
        {/* Soft aurora light behind the path */}
        <motion.div
          aria-hidden="true"
          style={{ x: parallaxX, y: parallaxY }}
          className="absolute inset-[6%] rounded-[45%] bg-gradient-to-tr from-powder via-ivory/40 to-gold/25 blur-2xl"
        />

        {/* Cursor-following light */}
        {!reduce && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              background: `radial-gradient(240px circle at ${(pointer.x + 0.5) * 100}% ${(pointer.y + 0.5) * 100}%, rgba(214,184,120,0.20), transparent 65%)`,
            }}
          />
        )}

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="absolute inset-0 h-full w-full"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="journey-gradient" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#B9D8F0" />
              <stop offset="55%" stopColor="#D6B878" />
              <stop offset="100%" stopColor="#B08F4C" />
            </linearGradient>
            <radialGradient id="journey-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D6B878" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#D6B878" stopOpacity="0" />
            </radialGradient>
          </defs>

          <path d={PATH} stroke="#243449" strokeOpacity="0.07" strokeWidth="14" strokeLinecap="round" />
          <motion.path
            d={PATH}
            stroke="url(#journey-gradient)"
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={reduce ? undefined : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 2.1, ease: [0.22, 1, 0.36, 1] }}
          />
          <path
            d={PATH}
            stroke="#FFFEFC"
            strokeOpacity="0.85"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="1 11"
            strokeDashoffset="0"
            className={cn(!reduce && 'animate-dash')}
          />

          <circle cx={NODES[4].x} cy={NODES[4].y} r="58" fill="url(#journey-glow)" />
          <circle cx={NODES[4].x} cy={NODES[4].y} r="24" stroke="#D6B878" strokeOpacity="0.35" strokeWidth="1" className={cn(!reduce && 'animate-pulseSoft')} />
        </svg>

        {/* Interactive nodes */}
        {NODES.map((node, index) => {
          const isActive = active === index
          const isLast = index === NODES.length - 1
          return (
            <div
              key={node.id}
              className="absolute z-10"
              style={{ left: `${(node.x / WIDTH) * 100}%`, top: `${(node.y / HEIGHT) * 100}%` }}
            >
              <button
                type="button"
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive((current) => (current === index ? null : current))}
                onFocus={() => setActive(index)}
                onBlur={() => setActive((current) => (current === index ? null : current))}
                onClick={() => setActive(isActive ? null : index)}
                aria-label={`${node.title}. ${node.detail}`}
                aria-expanded={isActive}
                className="group relative -translate-x-1/2 -translate-y-1/2 rounded-full p-2"
              >
                <span
                  className={cn(
                    'relative flex items-center justify-center rounded-full border transition-all duration-300',
                    isLast ? 'h-12 w-12' : 'h-9 w-9',
                    isActive
                      ? 'scale-110 border-gold bg-gold text-ink-deep shadow-gold'
                      : isLast
                        ? 'border-gold/60 bg-gold/15 text-gold-deep'
                        : 'border-ink/15 bg-card text-ink-soft group-hover:border-gold/60 group-hover:bg-gold/10',
                  )}
                >
                  {isLast ? <Sparkles className="h-5 w-5" aria-hidden="true" /> : <span className={cn('h-2 w-2 rounded-full', isActive ? 'bg-ink-deep' : 'bg-ink/35')} />}
                </span>
                <span className="pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap text-[10.5px] font-semibold tracking-wide text-ink-soft sm:text-[11px]">
                  {node.label}
                </span>
              </button>

              <AnimatePresence>
                {isActive && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      'pointer-events-none absolute bottom-full z-20 mb-4 w-60 rounded-xl border border-ink/10 bg-card/95 p-3.5 shadow-lift backdrop-blur',
                      node.align === 'right' && 'left-0',
                      node.align === 'left' && 'right-0',
                      node.align === 'center' && 'left-1/2 -translate-x-1/2',
                    )}
                    role="tooltip"
                  >
                    <p className="text-[12.5px] font-semibold text-ink">{node.title}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{node.detail}</p>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {node.skills.map((skill) => (
                        <span key={skill} className="rounded-full bg-powder/60 px-2 py-0.5 text-[10px] font-medium text-ink-soft">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}

        {/* Floating skill cards */}
        {FLOATING.map((chip) => (
          <motion.div
            key={chip.label}
            aria-hidden="true"
            style={{ top: chip.top, left: chip.left, x: parallaxX, y: parallaxY }}
            initial={reduce ? undefined : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 + chip.delay * 0.15, duration: 0.6 }}
            className="pointer-events-none absolute z-0"
          >
            <div
              className={cn(
                'flex items-center gap-1.5 rounded-full border border-ink/[0.07] bg-card/85 px-3 py-1.5 text-[11px] font-semibold text-ink-soft shadow-soft backdrop-blur-sm',
                !reduce && 'animate-float',
              )}
              style={{ animationDelay: `${chip.delay}s` }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              {chip.label}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-ink/[0.07] bg-card/70 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2 text-[11.5px] font-medium text-muted">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
          </span>
          {active === null ? 'Hover a milestone to preview your journey' : NODES[active].title}
        </div>
        <a href="#how-it-works" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-ink hover:text-gold-deep">
          See how it works
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  )
}
