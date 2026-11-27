/**
 * Curated, genuinely free learning resources. We attach these to AI-generated
 * roadmaps instead of trusting the model to invent URLs.
 */

export type Resource = { title: string; url: string; type: string }

const LIBRARY: Record<string, Resource[]> = {
  programming: [
    { title: 'CS50x — Introduction to Computer Science', url: 'https://cs50.harvard.edu/x/', type: 'Course' },
    { title: 'freeCodeCamp Responsive Web Design', url: 'https://www.freecodecamp.org/learn/', type: 'Course' },
    { title: 'MDN Web Docs — Learn Web Development', url: 'https://developer.mozilla.org/en-US/docs/Learn', type: 'Docs' },
    { title: 'Exercism — practice with mentorship', url: 'https://exercism.org/', type: 'Practice' },
    { title: 'roadmap.sh — developer roadmaps', url: 'https://roadmap.sh/', type: 'Guide' },
    { title: 'Git Book', url: 'https://git-scm.com/book/en/v2', type: 'Book' },
    { title: 'LeetCode Top Interview 150', url: 'https://leetcode.com/studyplan/top-interview-150/', type: 'Practice' },
    { title: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer', type: 'Guide' },
  ],
  data: [
    { title: 'SQLBolt — interactive SQL', url: 'https://sqlbolt.com/', type: 'Practice' },
    { title: 'Kaggle Learn — Python & Pandas', url: 'https://www.kaggle.com/learn', type: 'Course' },
    { title: 'Pandas 10 minutes to pandas', url: 'https://pandas.pydata.org/docs/user_guide/10min.html', type: 'Docs' },
    { title: 'Google Data Analytics foundations (audit free)', url: 'https://www.coursera.org/professional-certificates/google-data-analytics', type: 'Course' },
    { title: 'Storytelling with Data — blog', url: 'https://www.storytellingwithdata.com/blog', type: 'Guide' },
    { title: 'Mode SQL Tutorial', url: 'https://mode.com/sql-tutorial/', type: 'Tutorial' },
  ],
  ai: [
    { title: 'Google Machine Learning Crash Course', url: 'https://developers.google.com/machine-learning/crash-course', type: 'Course' },
    { title: 'Hugging Face — LLM Course', url: 'https://huggingface.co/learn', type: 'Course' },
    { title: 'fast.ai — Practical Deep Learning', url: 'https://course.fast.ai/', type: 'Course' },
    { title: 'Kaggle Learn — Intro to Machine Learning', url: 'https://www.kaggle.com/learn/intro-to-machine-learning', type: 'Course' },
    { title: 'scikit-learn user guide', url: 'https://scikit-learn.org/stable/user_guide.html', type: 'Docs' },
  ],
  security: [
    { title: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/', type: 'Reference' },
    { title: 'PortSwigger Web Security Academy', url: 'https://portswigger.net/web-security', type: 'Labs' },
    { title: 'TryHackMe — beginner paths', url: 'https://tryhackme.com/', type: 'Labs' },
    { title: 'Cloudflare Learning Center — security', url: 'https://www.cloudflare.com/learning/', type: 'Guide' },
  ],
  design: [
    { title: 'Figma Learn — design basics', url: 'https://help.figma.com/hc/en-us/categories/360002051613', type: 'Course' },
    { title: 'Laws of UX', url: 'https://lawsofux.com/', type: 'Reference' },
    { title: 'Refactoring UI — free chapters', url: 'https://www.refactoringui.com/', type: 'Guide' },
    { title: 'Nielsen Norman Group — UX articles', url: 'https://www.nngroup.com/articles/', type: 'Guide' },
  ],
  cloud: [
    { title: 'AWS Skill Builder — free digital courses', url: 'https://skillbuilder.aws/', type: 'Course' },
    { title: 'Microsoft Learn — Azure fundamentals', url: 'https://learn.microsoft.com/en-us/training/', type: 'Course' },
    { title: 'Google Cloud Skills Boost', url: 'https://www.cloudskillsboost.google/', type: 'Labs' },
    { title: 'Linux Foundation — free courses', url: 'https://training.linuxfoundation.org/resources/?_sft_product_type=free-course', type: 'Course' },
    { title: 'roadmap.sh — DevOps roadmap', url: 'https://roadmap.sh/devops', type: 'Guide' },
  ],
  product: [
    { title: 'Lenny’s Newsletter — product fundamentals', url: 'https://www.lennysnewsletter.com/', type: 'Reading' },
    { title: 'Reforge Blog', url: 'https://www.reforge.com/blog', type: 'Reading' },
    { title: 'Atlassian — product requirements docs', url: 'https://www.atlassian.com/agile/product-management/requirements', type: 'Guide' },
    { title: 'Google — Design Sprint Kit', url: 'https://designsprintkit.withgoogle.com/', type: 'Toolkit' },
  ],
  career: [
    { title: 'The Muse — STAR interview method', url: 'https://www.themuse.com/advice/star-interview-method', type: 'Guide' },
    { title: 'Harvard — resume and cover letter guide', url: 'https://careerservices.fas.harvard.edu/resources/', type: 'Guide' },
    { title: 'LinkedIn — profile checklist', url: 'https://www.linkedin.com/help/linkedin/answer/a507508', type: 'Guide' },
  ],
}

const ROLE_TRACKS: { match: RegExp; tracks: (keyof typeof LIBRARY)[] }[] = [
  { match: /(software|developer|engineer|frontend|front-end|backend|back-end|full.?stack|mobile|web)/i, tracks: ['programming', 'career'] },
  { match: /(data analyst|analytics|business intelligence|data science|data scientist)/i, tracks: ['data', 'programming', 'career'] },
  { match: /(ai|ml|machine learning|deep learning|nlp|llm)/i, tracks: ['ai', 'programming', 'career'] },
  { match: /(security|cyber|soc|penetration)/i, tracks: ['security', 'programming', 'career'] },
  { match: /(design|ux|ui|product design)/i, tracks: ['design', 'career'] },
  { match: /(cloud|devops|sre|platform|infrastructure)/i, tracks: ['cloud', 'programming', 'career'] },
  { match: /(product manager|product management|pm\b|program manager)/i, tracks: ['product', 'data', 'career'] },
]

export function resourcesForRole(role: string, stageIndex: number): Resource[] {
  const track = ROLE_TRACKS.find((entry) => entry.match.test(role || ''))
  const keys = track?.tracks ?? ['programming', 'career']
  const pool: Resource[] = []
  for (const key of keys) pool.push(...LIBRARY[key])

  // Rotate through the pool per stage so each stage gets a distinct trio.
  const start = (stageIndex * 3) % pool.length
  const picked: Resource[] = []
  for (let i = 0; i < 3; i += 1) {
    const item = pool[(start + i) % pool.length]
    if (item && !picked.some((p) => p.url === item.url)) picked.push(item)
  }
  return picked
}
