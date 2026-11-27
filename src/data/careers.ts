import {
  BarChart3,
  BrainCircuit,
  Cloud,
  Code2,
  Compass,
  PenTool,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

export type Career = {
  slug: string
  title: string
  blurb: string
  fit: string
  icon: LucideIcon
  skills: string[]
  tools: string[]
  starter: string
  stages: string[]
}

export const CAREERS: Career[] = [
  {
    slug: 'software-developer',
    title: 'Software Developer',
    blurb: 'Build products people use every day, from web apps to mobile experiences.',
    fit: 'You like solving logic puzzles and seeing your work ship quickly.',
    icon: Code2,
    skills: ['JavaScript / TypeScript', 'React', 'APIs & HTTP', 'Git & GitHub', 'Data structures', 'Testing'],
    tools: ['VS Code', 'GitHub', 'Node.js', 'Figma'],
    starter: 'A task manager with local persistence, then a full-stack version with auth.',
    stages: ['Programming fundamentals', 'Framework & data layer', 'Two portfolio projects', 'Open-source and portfolio site', 'Interview prep & applications'],
  },
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    blurb: 'Turn messy data into decisions leadership can act on.',
    fit: 'You enjoy patterns, spreadsheets and explaining numbers clearly.',
    icon: BarChart3,
    skills: ['SQL', 'Excel / Sheets', 'Python (pandas)', 'Data visualisation', 'Statistics', 'Stakeholder communication'],
    tools: ['PostgreSQL', 'Power BI', 'Tableau', 'Jupyter'],
    starter: 'An end-to-end analysis of a public dataset with a one-page insight memo.',
    stages: ['SQL & spreadsheets', 'Python analysis & visuals', 'Business case studies', 'Dashboard portfolio', 'Case interview practice'],
  },
  {
    slug: 'ai-ml-engineer',
    title: 'AI / ML Engineer',
    blurb: 'Ship models and AI features that hold up outside a notebook.',
    fit: 'You are comfortable with maths and curious about how models actually work.',
    icon: BrainCircuit,
    skills: ['Python', 'Linear algebra & statistics', 'PyTorch or scikit-learn', 'Model evaluation', 'MLOps basics', 'LLM integration'],
    tools: ['Jupyter', 'Hugging Face', 'Docker', 'Weights & Biases'],
    starter: 'A retrieval-augmented answer bot over your own documents, with an evaluation set.',
    stages: ['Maths & Python', 'Classical ML', 'Deep learning', 'Deployed AI project', 'Research reading & interviews'],
  },
  {
    slug: 'cybersecurity-analyst',
    title: 'Cybersecurity Analyst',
    blurb: 'Protect systems, investigate incidents and reduce real risk.',
    fit: 'You are methodical, curious about how things break, and calm under pressure.',
    icon: ShieldCheck,
    skills: ['Networking', 'Linux', 'OWASP Top 10', 'SIEM & log analysis', 'Incident response', 'Scripting'],
    tools: ['Wireshark', 'Burp Suite', 'Splunk', 'Kali Linux'],
    starter: 'A vulnerability report on a deliberately vulnerable app, plus remediation notes.',
    stages: ['Networking & Linux', 'Web security fundamentals', 'Hands-on labs', 'Home lab & write-ups', 'Blue-team interview prep'],
  },
  {
    slug: 'ui-ux-designer',
    title: 'UI/UX Designer',
    blurb: 'Design interfaces that feel effortless and solve real user problems.',
    fit: 'You notice bad experiences and want to fix them, not just decorate screens.',
    icon: PenTool,
    skills: ['User research', 'Wireframing', 'Typography & layout', 'Design systems', 'Prototyping', 'Accessibility'],
    tools: ['Figma', 'Maze', 'Framer', 'Notion'],
    starter: 'A redesign of a familiar app with a documented research and usability-test loop.',
    stages: ['Design fundamentals', 'Figma & prototyping', 'Case study projects', 'Portfolio narrative', 'Design interview exercises'],
  },
  {
    slug: 'cloud-engineer',
    title: 'Cloud Engineer',
    blurb: 'Design infrastructure that scales, stays cheap and never wakes you at 3am.',
    fit: 'You like systems, automation and making reliability measurable.',
    icon: Cloud,
    skills: ['Linux', 'Networking', 'AWS or Azure', 'Terraform', 'Docker & Kubernetes', 'CI/CD'],
    tools: ['AWS', 'Terraform', 'Docker', 'GitHub Actions'],
    starter: 'Deploy a containerised app with CI/CD, a custom domain and monitoring.',
    stages: ['Linux & networking', 'Cloud core services', 'Containers & infrastructure as code', 'Reliability project', 'Certification & interviews'],
  },
  {
    slug: 'product-manager',
    title: 'Product Manager',
    blurb: 'Decide what to build, why it matters and how success is measured.',
    fit: 'You enjoy connecting user problems to business outcomes and coordinating people.',
    icon: Compass,
    skills: ['Discovery & user interviews', 'Roadmapping', 'Metrics & analytics', 'Prioritisation', 'Stakeholder communication', 'Technical fluency'],
    tools: ['Jira', 'Notion', 'Amplitude', 'Figma'],
    starter: 'A product teardown with a metrics tree and a prioritised opportunity backlog.',
    stages: ['Product fundamentals', 'Discovery & analytics', 'Spec and roadmap artefact', 'Case-study portfolio', 'PM case interviews'],
  },
]

export const CAREER_TITLES = CAREERS.map((career) => career.title)

export const EDUCATION_LEVELS = [
  'High school',
  'Diploma / Certificate',
  'Bachelor’s in progress',
  'Bachelor’s degree',
  'Master’s in progress',
  'Master’s degree',
  'PhD',
  'Self-taught / Bootcamp',
]

export const EXPERIENCE_LEVELS = [
  'No experience yet',
  'Some coursework or projects',
  'Internship experience',
  '1-2 years professional',
  '3-5 years professional',
  '5+ years professional',
]

export const TIMELINES = ['3 months', '6 months', '9 months', '12 months', 'Flexible']

export const SKILL_SUGGESTIONS: Record<string, string[]> = {
  'Software Developer': ['JavaScript', 'TypeScript', 'React', 'Python', 'HTML/CSS', 'Git', 'Node.js', 'SQL', 'Java', 'Testing'],
  'Data Analyst': ['SQL', 'Excel', 'Python', 'Pandas', 'Tableau', 'Power BI', 'Statistics', 'Data cleaning', 'Dashboards'],
  'AI / ML Engineer': ['Python', 'NumPy', 'pandas', 'scikit-learn', 'PyTorch', 'Statistics', 'Linear algebra', 'Prompt engineering'],
  'Cybersecurity Analyst': ['Networking', 'Linux', 'Python', 'Wireshark', 'OWASP', 'Bash', 'Cryptography', 'SIEM'],
  'UI/UX Designer': ['Figma', 'Wireframing', 'User research', 'Typography', 'Prototyping', 'Design systems', 'Accessibility'],
  'Cloud Engineer': ['Linux', 'AWS', 'Docker', 'Terraform', 'Networking', 'Bash', 'Kubernetes', 'CI/CD', 'Azure'],
  'Product Manager': ['User research', 'Roadmapping', 'Analytics', 'SQL', 'Jira', 'Stakeholder management', 'A/B testing'],
}

export const SAMPLE_ROADMAP_STAGES = [
  {
    name: 'Foundations',
    duration: '4 weeks',
    skills: ['HTML/CSS', 'JavaScript'],
    detail: 'Cover the language basics properly, then rebuild three small interfaces from scratch.',
  },
  {
    name: 'Core technical skills',
    duration: '6 weeks',
    skills: ['React', 'APIs', 'Git'],
    detail: 'Ship a data-driven app with real API calls, routing and state management.',
  },
  {
    name: 'Practical projects',
    duration: '5 weeks',
    skills: ['Architecture', 'Testing'],
    detail: 'Build two portfolio pieces that solve a problem you can explain in one sentence.',
  },
  {
    name: 'Portfolio & visibility',
    duration: '3 weeks',
    skills: ['Writing', 'Positioning'],
    detail: 'Publish case studies with the problem, decisions and measurable result.',
  },
  {
    name: 'Interview preparation',
    duration: '4 weeks',
    skills: ['DSA', 'System design'],
    detail: 'Practise 60 problems, run mock interviews and rehearse your project stories.',
  },
]
