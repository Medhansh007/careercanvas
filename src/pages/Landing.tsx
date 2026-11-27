import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileSearch,
  FolderKanban,
  LineChart,
  MessagesSquare,
  Route,
  Sparkles,
  Target,
} from 'lucide-react'
import { HeroJourney } from '../components/HeroJourney'
import { MarketingNav } from '../components/MarketingNav'
import { Logo } from '../components/Logo'
import { Badge, Button, Reveal, SectionHeading } from '../components/ui'
import { CAREERS, SAMPLE_ROADMAP_STAGES } from '../data/careers'
import { cn } from '../lib/utils'

const FEATURES = [
  {
    icon: FileSearch,
    title: 'AI Resume Analyzer',
    description: 'Line-by-line feedback on structure, impact and the keywords your target role screens for.',
    tag: 'Resume score',
  },
  {
    icon: Target,
    title: 'Job Description Matcher',
    description: 'Paste a posting to see real skill overlap, the gaps that matter and a plan to close them.',
    tag: 'Match %',
  },
  {
    icon: Route,
    title: 'Career Roadmap Generator',
    description: 'A five-stage plan calibrated to your hours, experience and timeline — with tasks you can tick off.',
    tag: 'Core engine',
  },
  {
    icon: FolderKanban,
    title: 'AI Project Recommender',
    description: 'Portfolio projects that prove the exact skills your target role interviews on.',
    tag: 'Portfolio',
  },
  {
    icon: MessagesSquare,
    title: 'Mock Interview Studio',
    description: 'Technical, HR, behavioural and project interviews with scored feedback on every answer.',
    tag: 'Practice',
  },
  {
    icon: LineChart,
    title: 'Skill Gap Analyzer',
    description: 'See which skills are missing, which are urgent, and the shortest route to closing them.',
    tag: 'Skill map',
  },
]

const STEPS = [
  {
    title: 'Discover your current skills',
    description: 'Bring your resume and honest self-assessment. We map what you already have.',
  },
  {
    title: 'Understand your opportunities',
    description: 'Compare your profile against real role expectations and job descriptions.',
  },
  {
    title: 'Build your personalized roadmap',
    description: 'Get five stages of objectives, projects and tasks sized to your weekly hours.',
  },
  {
    title: 'Track progress and prepare',
    description: 'Tick off tasks, rehearse interviews and watch your readiness score move.',
  },
]

export default function Landing() {
  const reduce = useReducedMotion()

  return (
    <div className="relative min-h-screen overflow-x-clip bg-ivory">
      <MarketingNav />
      <main>
        {/* ------------------------------- HERO ------------------------------- */}
        <section className="relative overflow-hidden pb-20 pt-28 sm:pb-28 sm:pt-36">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="aurora -right-24 -top-24 h-[420px] w-[420px] bg-powder animate-drift" />
            <div className="aurora -left-32 top-40 h-[380px] w-[380px] bg-gold/25 animate-drift [animation-delay:-8s]" />
            <div className="aurora bottom-0 left-1/3 h-[300px] w-[300px] bg-sky/40" />
            <div className="absolute inset-0 surface-grid opacity-[0.35] [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_72%)]" />
          </div>

          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
            <div>
              <motion.div
                initial={reduce ? undefined : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="inline-flex items-center gap-2 rounded-full border border-ink/[0.08] bg-card/80 px-3.5 py-1.5 shadow-soft backdrop-blur"
              >
                <Sparkles className="h-3.5 w-3.5 text-gold-deep" aria-hidden="true" />
                <span className="text-[11.5px] font-semibold tracking-wide text-ink-soft">
                  AI career studio · free to start
                </span>
              </motion.div>

              <motion.h1
                initial={reduce ? undefined : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                className="mt-6 text-[clamp(2.9rem,6.6vw,4.9rem)] font-normal leading-[0.96] tracking-[-0.03em] text-ink"
              >
                Your Career Is
                <br />a{' '}
                <span className="relative inline-block italic text-ink-soft">
                  Canvas.
                  <svg
                    className="absolute -bottom-2 left-0 w-full"
                    height="12"
                    viewBox="0 0 240 12"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M3 8.5C58 2.5 132 2 237 6" stroke="#D6B878" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
              </motion.h1>

              <motion.p
                initial={reduce ? undefined : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.16 }}
                className="mt-8 max-w-[30rem] text-[16.5px] leading-[1.75] text-muted"
              >
                Discover your potential, develop the right skills, and build a future that reflects your ambitions.
              </motion.p>

              <motion.div
                initial={reduce ? undefined : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.24 }}
                className="mt-9 flex flex-wrap items-center gap-3"
              >
                <Link to="/signup">
                  <Button size="lg" className="group">
                    Build My Career Path
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Button>
                </Link>
                <a href="#careers">
                  <Button variant="secondary" size="lg">
                    Explore Career Paths
                  </Button>
                </a>
              </motion.div>

              <motion.div
                initial={reduce ? undefined : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.36 }}
                className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-medium text-muted"
              >
                {['No credit card required', 'Your data stays yours', 'AI guidance, not guarantees'].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-gold-deep" aria-hidden="true" />
                    {item}
                  </span>
                ))}
              </motion.div>
            </div>

            <motion.div
              initial={reduce ? undefined : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <HeroJourney />
            </motion.div>
          </div>
        </section>

        {/* ---------------------------- ROLE MARQUEE --------------------------- */}
        <section className="border-y border-ink/[0.07] bg-beige/45 py-5">
          <div className="marquee relative overflow-hidden">
            <div className="marquee-track flex w-max items-center gap-10">
              {[...CAREERS, ...CAREERS].map((career, index) => (
                <span key={`${career.slug}-${index}`} className="flex items-center gap-10 whitespace-nowrap">
                  <span className="flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-[0.18em] text-ink-soft/80">
                    <career.icon className="h-4 w-4 text-gold-deep" aria-hidden="true" />
                    {career.title}
                  </span>
                  <span className="h-1 w-1 rounded-full bg-gold/60" aria-hidden="true" />
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------ FEATURES ---------------------------- */}
        <section id="features" className="relative mx-auto max-w-6xl scroll-mt-24 px-5 py-24 sm:px-8">
          <Reveal>
            <SectionHeading
              eyebrow="The toolkit"
              title={
                <>
                  Six tools that replace
                  <br className="hidden sm:block" /> guesswork with a plan.
                </>
              }
              description="Everything you need between “I want a better career” and “I start on Monday” — in one calm workspace."
            />
          </Reveal>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 0.06}>
                <article className="group relative h-full overflow-hidden rounded-2xl border border-ink/[0.08] bg-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-lift">
                  <div
                    className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gold/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-xl border border-ink/[0.07] bg-ivory text-ink transition-colors duration-300 group-hover:border-gold/40 group-hover:bg-gold/10 group-hover:text-gold-deep">
                      <feature.icon className="h-[19px] w-[19px]" aria-hidden="true" />
                    </span>
                    <Badge tone="gold" className="opacity-70">
                      {feature.tag}
                    </Badge>
                  </div>
                  <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.01em] text-ink">{feature.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{feature.description}</p>
                  <Link
                    to="/signup"
                    className="mt-5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-ink transition group-hover:text-gold-deep"
                  >
                    Try it free
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ---------------------------- HOW IT WORKS -------------------------- */}
        <section id="how-it-works" className="relative scroll-mt-24 border-y border-ink/[0.07] bg-beige/40 py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
              <Reveal>
                <SectionHeading
                  eyebrow="How it works"
                  title={
                    <>
                      From curiosity
                      <br /> to a plan you can run.
                    </>
                  }
                  description="Four steps. No jargon, no filler — and you can change direction at any point."
                />
                <div className="mt-8 flex flex-wrap gap-2">
                  <Badge tone="sky">7 career tracks</Badge>
                  <Badge tone="neutral">5-stage roadmaps</Badge>
                  <Badge tone="gold">60-free AI runs a day</Badge>
                </div>
              </Reveal>

              <div className="relative">
                <div className="absolute left-[22px] top-3 bottom-3 w-px bg-ink/10 sm:left-[26px]" aria-hidden="true" />
                <ol className="space-y-3">
                  {STEPS.map((step, index) => (
                    <Reveal key={step.title} delay={index * 0.08}>
                      <li className="relative flex gap-5 rounded-2xl border border-transparent bg-card/40 p-4 transition hover:border-ink/[0.07] hover:bg-card">
                        <span className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/40 bg-card font-display text-[15px] font-semibold text-gold-deep shadow-soft sm:h-[54px] sm:w-[54px] sm:text-lg">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="pt-1">
                          <h3 className="text-[15.5px] font-semibold text-ink">{step.title}</h3>
                          <p className="mt-1 text-[13px] leading-relaxed text-muted">{step.description}</p>
                        </div>
                      </li>
                    </Reveal>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        <CareerExplorer />

        {/* -------------------------- ROADMAP PREVIEW ------------------------- */}
        <section id="roadmap" className="relative scroll-mt-24 bg-ink px-5 py-24 text-ivory sm:px-8">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -left-20 top-10 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
            <div className="absolute -right-10 bottom-0 h-80 w-80 rounded-full bg-sky/10 blur-3xl" />
          </div>
          <div className="relative mx-auto max-w-6xl">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <div className="mb-4 flex items-center gap-3">
                  <span className="h-px w-8 bg-gold/70" aria-hidden="true" />
                  <span className="eyebrow text-gold">Inside the roadmap</span>
                </div>
                <h2 className="text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.06] text-ivory">
                  A roadmap, not a to-do list.
                </h2>
                <p className="mt-4 max-w-lg text-[14.5px] leading-relaxed text-ivory/60">
                  Every stage carries objectives, the skills it unlocks, projects to build, real free resources and tasks sized
                  to the hours you actually have.
                </p>
              </div>
              <Badge tone="gold" className="w-fit">
                Sample roadmap · for illustration
              </Badge>
            </div>

            <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {SAMPLE_ROADMAP_STAGES.map((stage, index) => (
                <Reveal key={stage.name} delay={index * 0.07}>
                  <div
                    className={cn(
                      'relative h-full rounded-2xl border border-ivory/10 bg-ivory/[0.04] p-5 transition hover:border-gold/40 hover:bg-ivory/[0.07]',
                      index === 0 && 'border-gold/30 bg-gold/[0.06]',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold/80">
                        Stage {index + 1}
                      </span>
                      <span className="text-[10.5px] text-ivory/40">{stage.duration}</span>
                    </div>
                    <h3 className="mt-3 text-[15px] font-semibold text-ivory">{stage.name}</h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-ivory/55">{stage.detail}</p>
                    <div className="mt-4 flex flex-wrap gap-1">
                      {stage.skills.map((skill) => (
                        <span key={skill} className="rounded-full border border-ivory/10 px-2 py-0.5 text-[10px] text-ivory/60">
                          {skill}
                        </span>
                      ))}
                    </div>
                    <div className="mt-5 h-1 overflow-hidden rounded-full bg-ivory/10">
                      <motion.div
                        className="h-full rounded-full bg-gold"
                        initial={reduce ? { width: '0%' } : { width: 0 }}
                        whileInView={{ width: index === 0 ? '72%' : index === 1 ? '35%' : '0%' }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.2, delay: 0.25 + index * 0.1 }}
                      />
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link to="/signup">
                <Button variant="gold" size="lg">
                  Generate my roadmap
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <p className="text-[12px] text-ivory/45">Personalised from your skills, goals and weekly study time.</p>
            </div>
          </div>
        </section>

        {/* ------------------------------- CTA -------------------------------- */}
        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <Reveal>
            <div className="relative overflow-hidden rounded-4xl border border-ink/[0.08] bg-beige px-8 py-14 text-center sm:px-16">
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                <div className="aurora -left-10 -top-16 h-56 w-56 bg-powder" />
                <div className="aurora -bottom-20 -right-10 h-64 w-64 bg-gold/30" />
              </div>
              <div className="relative mx-auto max-w-xl">
                <h2 className="text-[clamp(2rem,4vw,3rem)] leading-[1.05] text-ink">
                  Start with the career you want.
                  <br />
                  <span className="italic text-ink-soft">We will map the rest.</span>
                </h2>
                <p className="mx-auto mt-5 max-w-md text-[14.5px] leading-relaxed text-muted">
                  Create a free account, complete a two-minute profile and get your first roadmap today.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <Link to="/signup">
                    <Button size="lg">
                      Build My Career Path
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Link to="/signin">
                    <Button variant="secondary" size="lg">
                      I already have an account
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <Footer />
    </div>
  )
}

/* ------------------------------ CAREER EXPLORER ----------------------------- */

function CareerExplorer() {
  const [selected, setSelected] = useState(CAREERS[0])

  return (
    <section id="careers" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24 sm:px-8">
      <Reveal>
        <SectionHeading
          eyebrow="Career paths"
          title={
            <>
              Explore where you
              <br className="hidden sm:block" /> could go.
            </>
          }
          description="Seven tracks, each with the skills that matter, the tools teams use and the first project worth building."
        />
      </Reveal>

      <div className="mt-12 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="grid gap-3 sm:grid-cols-2">
          {CAREERS.map((career, index) => {
            const active = selected.slug === career.slug
            return (
              <Reveal key={career.slug} delay={index * 0.04}>
                <button
                  type="button"
                  onClick={() => setSelected(career)}
                  aria-pressed={active}
                  className={cn(
                    'group h-full w-full rounded-2xl border p-5 text-left transition-all duration-300',
                    active
                      ? 'border-gold/50 bg-card shadow-lift'
                      : 'border-ink/[0.08] bg-card/60 hover:-translate-y-0.5 hover:border-ink/20 hover:bg-card hover:shadow-soft',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'grid h-10 w-10 place-items-center rounded-xl border transition',
                        active ? 'border-gold/40 bg-gold/10 text-gold-deep' : 'border-ink/[0.07] bg-ivory text-ink-soft',
                      )}
                    >
                      <career.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className={cn(
                        'h-4 w-4 transition',
                        active ? 'text-gold-deep' : 'text-ink/25 group-hover:text-ink/50',
                      )}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold text-ink">{career.title}</h3>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{career.blurb}</p>
                </button>
              </Reveal>
            )
          })}
        </div>

        <Reveal delay={0.1}>
          <div className="sticky top-24 rounded-2xl border border-ink/[0.08] bg-card p-6 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-ivory">
                <selected.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold-deep">Career track</p>
                <h3 className="text-[17px] font-semibold text-ink">{selected.title}</h3>
              </div>
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-muted">{selected.fit}</p>

            <div className="mt-5">
              <p className="eyebrow mb-2.5">Skills that matter</p>
              <div className="flex flex-wrap gap-1.5">
                {selected.skills.map((skill) => (
                  <span key={skill} className="chip">
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <p className="eyebrow mb-2.5">Tools teams use</p>
              <div className="flex flex-wrap gap-1.5">
                {selected.tools.map((tool) => (
                  <span key={tool} className="rounded-full bg-powder/60 px-2.5 py-1 text-[11px] font-medium text-ink-soft">
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-gold/25 bg-gold/[0.07] p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-gold-deep">First project</p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">{selected.starter}</p>
            </div>

            <div className="mt-6">
              <p className="eyebrow mb-3">Five-stage path</p>
              <ol className="space-y-2.5">
                {selected.stages.map((stage, index) => (
                  <li key={stage} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-ink/15 text-[10px] font-semibold text-ink-soft">
                      {index + 1}
                    </span>
                    <span className="text-[12.5px] leading-snug text-ink-soft">{stage}</span>
                  </li>
                ))}
              </ol>
            </div>

            <Link to="/signup" className="mt-6 block">
              <Button className="w-full" variant="secondary">
                Start this path
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------------------------------- FOOTER ---------------------------------- */

function Footer() {
  return (
    <footer className="border-t border-ink/[0.07] bg-ivory">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
              Design your future. Build your potential. An AI career studio for students, graduates and career switchers.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:gap-16">
            <div>
              <p className="eyebrow mb-3">Product</p>
              <ul className="space-y-2 text-[12.5px] text-ink-soft">
                <li>
                  <a href="#features" className="link-underline">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#careers" className="link-underline">
                    Career paths
                  </a>
                </li>
                <li>
                  <a href="#roadmap" className="link-underline">
                    Roadmap engine
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="eyebrow mb-3">Account</p>
              <ul className="space-y-2 text-[12.5px] text-ink-soft">
                <li>
                  <Link to="/signup" className="link-underline">
                    Create account
                  </Link>
                </li>
                <li>
                  <Link to="/signin" className="link-underline">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/signin?reset=1" className="link-underline">
                    Reset password
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-ink/[0.07] pt-6 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CareerCanvas. Built for real career decisions.</p>
          <p className="max-w-md sm:text-right">
            AI output is an estimate for guidance only. It does not guarantee interviews, offers or ATS success.
          </p>
        </div>
      </div>
    </footer>
  )
}
