import "server-only"
import { and, desc, eq, sql } from "drizzle-orm"
import { db } from "@/utils/db"
import { Subscription } from "@/utils/schema"

let initialized
export function ensureSubscriptionTable() {
  if (!initialized) initialized = db.execute(sql.raw('CREATE TABLE IF NOT EXISTS "subscription" ("id" serial PRIMARY KEY, "clerkUserId" varchar NOT NULL, "userEmail" varchar NOT NULL, "plan" varchar NOT NULL, "status" varchar NOT NULL, "stripeSessionId" varchar NOT NULL UNIQUE, "amountTotal" varchar, "currency" varchar, "createdAt" varchar NOT NULL, "updatedAt" varchar NOT NULL)'))
  return initialized
}

export function getSubscriptionExpiry(subscription) {
  if (!["monthly", "yearly"].includes(subscription.plan)) return null
  const startsAt = new Date(subscription.createdAt)
  if (!Number.isFinite(startsAt.getTime())) return null

  const monthsToAdd = subscription.plan === "monthly" ? 1 : 12
  const targetMonthIndex = startsAt.getUTCFullYear() * 12 + startsAt.getUTCMonth() + monthsToAdd
  const targetYear = Math.floor(targetMonthIndex / 12)
  const targetMonth = targetMonthIndex % 12
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()
  const expiresAt = new Date(startsAt)
  expiresAt.setUTCFullYear(targetYear, targetMonth, Math.min(startsAt.getUTCDate(), lastDayOfTargetMonth))
  return expiresAt
}

export async function getActiveSubscription(clerkUserId) {
  await ensureSubscriptionTable()
  const subscriptions = await db.select().from(Subscription).where(
    and(eq(Subscription.clerkUserId, clerkUserId), eq(Subscription.status, "active"))
  ).orderBy(desc(Subscription.id))

  for (const subscription of subscriptions) {
    const expiresAt = getSubscriptionExpiry(subscription)
    if (expiresAt && expiresAt.getTime() > Date.now()) {
      return { ...subscription, expiresAt: expiresAt.toISOString() }
    }
  }

  return null
}
