import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  History,
  Lightbulb,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  ProgressBar,
  ProgressRing,
  Skeleton,
  Textarea,
  useToast,
} from '../components/ui'
import { api, ApiError, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { ResumeAnalysisResponse, ResumeHistoryItem } from '../lib/types'
import { cn, relativeTime, scoreTone } from '../lib/utils'

const LOADING_STEPS = [
  'Reading your resume structure…',
  'Extracting skills and technologies…',
  'Comparing against the target role…',
  'Checking keyword coverage and impact…',
  'Scoring and writing suggestions…',
]

export default function ResumePage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [params] = useSearchParams()

  const [targetRole, setTargetRole] = useState(profile?.targetRole ?? '')
  const [resumeText, setResumeText] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [showJd, setShowJd] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const [readingFile, setReadingFile] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [result, setResult] = useState<ResumeAnalysisResponse | null>(null)
  const [history, setHistory] = useState<ResumeHistoryItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (profile?.targetRole) setTargetRole((current) => current || profile.targetRole)
  }, [profile?.targetRole])

  useEffect(() => {
    api
      .resumeHistory()
      .then((data) => setHistory(data.analyses))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const id = params.get('id')
    if (!id) return
    api
      .getResumeAnalysis(id)
      .then((data) => setResult(data))
      .catch((caught) => toast(errorMessage(caught), 'error'))
  }, [params, toast])

  useEffect(() => {
    if (!analyzing) return
    const timer = window.setInterval(() => {
      setLoadingStep((current) => (current + 1) % LOADING_STEPS.length)
    }, 2400)
    return () => window.clearInterval(timer)
  }, [analyzing])

  async function handleFile(file: File) {
    if (file.size > 6 * 1024 * 1024) {
      toast('That PDF is larger than 6 MB. Try a smaller file or paste the text.', 'error')
      return
    }
    setReadingFile(true)
    try {
      const pdfjs = await import('pdfjs-dist')
      const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default
      const buffer = await file.arrayBuffer()
      const document = await pdfjs.getDocument({ data: buffer }).promise
      let text = ''
      const pages = Math.min(document.numPages, 12)
      for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
        const page = await document.getPage(pageNumber)
        const content = await page.getTextContent()
        text += content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
        text += '\n'
      }
      const cleaned = text.trim()
      if (cleaned.length < 80) {
        toast('We could not read text from that PDF (it may be a scan). Paste the text instead.', 'error')
      } else {
        setResumeText(cleaned)
        setFileName(file.name)
        toast('Resume text extracted. Review it, then analyze.', 'success')
      }
    } catch {
      toast('Could not read that PDF. Paste the text instead.', 'error')
    } finally {
      setReadingFile(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function analyze() {
    setError(null)
    if (resumeText.trim().length < 200) {
      setError('Add at least a few lines of your resume (200+ characters).')
      return
    }
    if (!targetRole.trim()) {
      setError('Set the role you are targeting.')
      return
    }
    setAnalyzing(true)
    setLoadingStep(0)
    try {
      const data = await api.analyzeResume({ resumeText, targetRole, jobDescription: jobDescription || undefined })
      setResult(data)
      setHistory((current) => [
        { id: data.id, targetRole: data.targetRole, score: data.analysis.score, createdAt: data.createdAt },
        ...current.filter((item) => item.id !== data.id),
      ])
      toast('Analysis ready.', 'success')
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'ai_not_configured') {
        setError(caught.message)
      } else {
        setError(errorMessage(caught))
      }
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="AI resume analyzer"
        title="Make your resume earn the second look."
        description="Upload or paste your resume and get a scored review: structure, impact, missing keywords and rewritten bullet points."
        action={
          history.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={() => setResult(null)}>
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              New analysis
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Input */}
        <Card className="h-fit p-6">
          <div className="space-y-4">
            <Field label="Target role" htmlFor="role" hint="Who is reading this resume?">
              <Input
                id="role"
                value={targetRole}
                onChange={(event) => setTargetRole(event.target.value)}
                placeholder="e.g. Junior Data Analyst"
              />
            </Field>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="label mb-0">Your resume</span>
                <span className="text-[11px] text-muted">{resumeText.length.toLocaleString()} characters</span>
              </div>

              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  const file = event.dataTransfer.files?.[0]
                  if (file) void handleFile(file)
                }}
                className="rounded-xl border border-dashed border-ink/20 bg-ivory/50 p-4 text-center transition hover:border-gold/50"
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  id="resume-file"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) void handleFile(file)
                  }}
                />
                <Upload className="mx-auto h-5 w-5 text-gold-deep" aria-hidden="true" />
                <p className="mt-2 text-[12.5px] font-medium text-ink">
                  {readingFile ? 'Reading PDF…' : fileName ? fileName : 'Drop a PDF here'}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">Read in your browser — the file itself is never uploaded.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  loading={readingFile}
                  onClick={() => fileInput.current?.click()}
                >
                  Choose PDF
                </Button>
              </div>

              <Textarea
                id="resume"
                className="mt-3 min-h-[220px] text-[13px]"
                value={resumeText}
                onChange={(event) => {
                  setResumeText(event.target.value)
                  setFileName(null)
                }}
                placeholder="Or paste your resume text here — summary, experience, projects, education, skills…"
                aria-label="Resume text"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowJd((value) => !value)}
              className="flex w-full items-center justify-between rounded-lg border border-ink/[0.07] bg-ivory/60 px-3 py-2 text-[12px] font-medium text-ink-soft"
              aria-expanded={showJd}
            >
              Add a job description (optional)
              <span className="text-muted">{showJd ? '−' : '+'}</span>
            </button>

            {showJd && (
              <Textarea
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                placeholder="Paste the job posting to tailor the review to a specific role…"
                className="min-h-[120px] text-[13px]"
                aria-label="Job description"
              />
            )}

            {error && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700"
                role="alert"
              >
                <span className="min-w-0 flex-1">{error}</span>
                <Button size="sm" variant="secondary" onClick={analyze} loading={analyzing}>
                  Try again
                </Button>
              </div>
            )}

            <Button className="w-full" onClick={analyze} loading={analyzing} disabled={readingFile}>
              {!analyzing && <Sparkles className="h-4 w-4" aria-hidden="true" />}
              {analyzing ? 'Analyzing…' : 'Analyze my resume'}
            </Button>

            <p className="text-[11px] leading-relaxed text-muted">
              Your resume text is stored with your account so you can revisit analyses. Only you can read it.
            </p>
          </div>
        </Card>

        {/* Output */}
        <div className="space-y-4">
          {analyzing && <AnalyzingCard step={loadingStep} />}

          {!analyzing && !result && (
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-gold-deep" aria-hidden="true" />
                <h2 className="text-[14px] font-semibold text-ink">What you get back</h2>
              </div>
              <ul className="mt-4 space-y-3">
                {[
                  'A 0-100 quality estimate with four sub-scores: clarity, impact, relevance and keywords',
                  'Specific strengths and weaknesses, not generic praise',
                  'The skills and keywords your target role expects but your resume is missing',
                  'Rewritten bullet points you can paste straight into your resume',
                  'An honest note on formatting and ATS parseability',
                ].map((item) => (
                  <li key={item} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-5 rounded-xl border border-sky/60 bg-powder/40 p-3.5">
                <p className="text-[11.5px] leading-relaxed text-ink-soft">
                  Tip: paste the exact job posting for the role you want. The review becomes much more specific.
                </p>
              </div>
            </Card>
          )}

          {!analyzing && result && <AnalysisResult result={result} />}

          {history.length > 0 && (
            <Card className="p-4">
              <p className="eyebrow mb-3">Previous analyses</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {history.slice(0, 8).map((item) => {
                  const tone = scoreTone(item.score)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        api
                          .getResumeAnalysis(item.id)
                          .then((data) => setResult(data))
                          .catch((caught) => toast(errorMessage(caught), 'error'))
                      }}
                      className={cn(
                        'min-w-[132px] shrink-0 rounded-xl border px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-soft',
                        result?.id === item.id ? 'border-gold/50 bg-gold/[0.07]' : 'border-ink/[0.08] bg-ivory/50',
                      )}
                    >
                      <p className={cn('text-[15px] font-display', tone.className.split(' ')[0])}>{item.score}</p>
                      <p className="truncate text-[11px] font-medium text-ink">{item.targetRole}</p>
                      <p className="text-[10px] text-muted">{relativeTime(item.createdAt)}</p>
                    </button>
                  )
                })}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function AnalyzingCard({ step }: { step: number }) {
  return (
    <Card className="overflow-hidden p-6">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 animate-pulse text-gold-deep" aria-hidden="true" />
        <p className="text-[13px] font-semibold text-ink">Analyzing your resume</p>
      </div>
      <p className="mt-1 text-[12px] text-muted">{LOADING_STEPS[step]}</p>
      <div className="mt-5 space-y-2.5">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-9/12" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-16" />
        ))}
      </div>
      <p className="mt-5 text-[11px] text-muted">This usually takes 10-25 seconds with a free model.</p>
    </Card>
  )
}

function AnalysisResult({ result }: { result: ResumeAnalysisResponse }) {
  const { analysis } = result
  const tone = scoreTone(analysis.score)

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-4">
      <Card className="relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-gold/10 blur-2xl" aria-hidden="true" />
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <ProgressRing value={analysis.score} size={148} label="Score" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={analysis.score >= 75 ? 'success' : analysis.score >= 55 ? 'warn' : 'danger'}>{tone.label}</Badge>
              <Badge tone="neutral">{result.targetRole}</Badge>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">{analysis.summary}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {Object.entries(analysis.dimensions).map(([key, value]) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="capitalize text-muted">{key}</span>
                    <span className="font-semibold text-ink-soft">{value}%</span>
                  </div>
                  <ProgressBar value={value} tone={key === 'keywords' ? 'sky' : 'gold'} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Strengths
          </p>
          <ul className="mt-3 space-y-2">
            {analysis.strengths.map((item) => (
              <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-ink-soft">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-rose-700">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            Weaknesses
          </p>
          <ul className="mt-3 space-y-2">
            {analysis.weaknesses.map((item) => (
              <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-ink-soft">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-rose-400" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {analysis.missingSkills.length > 0 && (
        <Card className="p-5">
          <p className="text-[12.5px] font-semibold text-ink">Missing skills and keywords</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {analysis.missingSkills.map((skill) => (
              <span key={skill} className="rounded-full border border-gold/35 bg-gold/[0.08] px-2.5 py-1 text-[11.5px] font-medium text-gold-deep">
                {skill}
              </span>
            ))}
          </div>
        </Card>
      )}

      {analysis.suggestions.length > 0 && (
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
            <Lightbulb className="h-4 w-4 text-gold-deep" aria-hidden="true" />
            Improvement suggestions
          </p>
          <ol className="mt-3 space-y-3">
            {analysis.suggestions.map((suggestion, index) => (
              <li key={suggestion.title} className="flex gap-3">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ivory text-[10px] font-semibold text-ink-soft">
                  {index + 1}
                </span>
                <div>
                  <p className="text-[12.5px] font-semibold text-ink">{suggestion.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{suggestion.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {analysis.improvedBullets.length > 0 && (
        <Card className="p-5">
          <p className="text-[12.5px] font-semibold text-ink">Rewritten bullet points</p>
          <p className="mt-1 text-[11.5px] text-muted">Copy these, then replace the invented numbers with your real ones.</p>
          <div className="mt-4 space-y-3">
            {analysis.improvedBullets.map((bullet, index) => (
              <div key={index} className="rounded-xl border border-ink/[0.07] bg-ivory/50 p-3.5">
                <p className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
                  <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                  <span className="line-through decoration-rose-300/70">{bullet.before}</span>
                </p>
                <p className="mt-2 flex gap-2 text-[12px] leading-relaxed text-ink">
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  {bullet.after}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {analysis.atsNotes && (
        <Card className="p-5">
          <p className="text-[12.5px] font-semibold text-ink">Formatting & ATS notes</p>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">{analysis.atsNotes}</p>
        </Card>
      )}

      <AiDisclaimer />
    </motion.div>
  )
}
