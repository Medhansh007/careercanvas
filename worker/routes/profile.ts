import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { getProfile } from '../lib/db'
import { currentUser, int, jsonError, readBody, text } from '../lib/http'
import { requireAuth } from './auth'

const profile = new Hono<AppEnv>()

profile.use('*', requireAuth)

profile.get('/profile', async (c) => {
  const user = currentUser(c)
  const data = await getProfile(c.env.DB, user.id)
  return c.json({ profile: data })
})

profile.put('/profile', async (c) => {
  const user = currentUser(c)
  const body = await readBody(c)

  const education = text(body.education, 80)
  const experience = text(body.experience, 40)
  const targetRole = text(body.targetRole, 80)
  const timeline = text(body.timeline, 60)
  const goals = text(body.goals, 1200)
  const hoursPerWeek = int(body.hoursPerWeek, 0, 80, 0)
  const rawSkills = Array.isArray(body.skills) ? body.skills : []
  const skills = rawSkills
    .filter((skill): skill is string => typeof skill === 'string')
    .map((skill) => skill.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 24)

  if (targetRole.length < 2) {
    return jsonError(c, 400, 'invalid_role', 'Choose the career you are working towards.')
  }
  if (skills.length === 0) {
    return jsonError(c, 400, 'invalid_skills', 'Add at least one skill you already have.')
  }

  const onboarded = targetRole.length >= 2 && skills.length > 0 ? 1 : 0
  const now = Date.now()

  await c.env.DB.prepare(
    `INSERT INTO profiles (user_id, education, experience, target_role, skills, hours_per_week, timeline, goals, onboarded, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       education = excluded.education,
       experience = excluded.experience,
       target_role = excluded.target_role,
       skills = excluded.skills,
       hours_per_week = excluded.hours_per_week,
       timeline = excluded.timeline,
       goals = excluded.goals,
       onboarded = excluded.onboarded,
       updated_at = excluded.updated_at`,
  )
    .bind(user.id, education, experience, targetRole, JSON.stringify(skills), hoursPerWeek, timeline, goals, onboarded, now)
    .run()

  const saved = await getProfile(c.env.DB, user.id)
  return c.json({ profile: saved })
})

export default profile
