export function cn(...values: (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(' ')
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] || name
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.round(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return formatDate(timestamp)
}

export function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function scoreTone(score: number): { label: string; className: string; bar: string } {
  if (score >= 80) return { label: 'Strong', className: 'text-emerald-700 bg-emerald-50 border-emerald-200', bar: 'bg-emerald-500' }
  if (score >= 60) return { label: 'Developing', className: 'text-amber-700 bg-amber-50 border-amber-200', bar: 'bg-amber-500' }
  if (score > 0) return { label: 'Needs work', className: 'text-rose-700 bg-rose-50 border-rose-200', bar: 'bg-rose-400' }
  return { label: 'Not started', className: 'text-muted bg-ivory border-ink/10', bar: 'bg-ink/20' }
}
