import { NextResponse } from "next/server"
import { count, eq, sql } from "drizzle-orm"
import { db } from "@/utils/db"
import { MockInterview, UserAnswer } from "@/utils/schema"
import { getAuthenticatedUser } from "@/utils/server-user"
import { getActiveSubscription } from "@/utils/subscriptions"

export async function GET() {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const subscription = await getActiveSubscription(user.id)
  if (!subscription) return NextResponse.json({ isSubscribed: false })

  const [interviews, answerStats] = await Promise.all([
    db.select({
      mockId: MockInterview.mockId,
      jobPosition: MockInterview.jobPosition,
      createdAt: MockInterview.createdAt,
    }).from(MockInterview).where(eq(MockInterview.createdBy, user.email)).orderBy(MockInterview.id),
    db.select({
      mockId: UserAnswer.mockIdRef,
      answerCount: count(UserAnswer.rating),
      averageScore: sql`AVG(CAST(${UserAnswer.rating} AS NUMERIC))`,
    }).from(UserAnswer).where(eq(UserAnswer.userEmail, user.email)).groupBy(UserAnswer.mockIdRef),
  ])

  const statsByInterview = new Map(answerStats.map((stats) => [stats.mockId, {
    answerCount: Number(stats.answerCount),
    averageScore: Number(stats.averageScore),
  }]))
  const completedInterviews = interviews.flatMap((interview) => {
    const stats = statsByInterview.get(interview.mockId)
    if (!stats || !stats.answerCount || !Number.isFinite(stats.averageScore)) return []
    return [{ ...interview, ...stats }]
  })
  const answerCount = completedInterviews.reduce((total, interview) => total + interview.answerCount, 0)
  const averageScore = answerCount
    ? completedInterviews.reduce((total, interview) => total + interview.averageScore * interview.answerCount, 0) / answerCount
    : null
  const highestInterview = completedInterviews.reduce(
    (highest, interview) => !highest || interview.averageScore > highest.averageScore ? interview : highest,
    null
  )
  const lowestInterview = completedInterviews.reduce(
    (lowest, interview) => !lowest || interview.averageScore < lowest.averageScore ? interview : lowest,
    null
  )
  const scoreSummary = (interview) => interview ? {
    jobPosition: interview.jobPosition,
    createdAt: interview.createdAt,
    averageScore: Math.round(interview.averageScore * 10) / 10,
  } : null

  return NextResponse.json({
    isSubscribed: true,
    expiresAt: subscription.expiresAt,
    completedInterviewCount: completedInterviews.length,
    answerCount,
    averageScore,
    highestInterview: scoreSummary(highestInterview),
    lowestInterview: scoreSummary(lowestInterview),
    recentInterviews: completedInterviews.slice(-6).map(({ mockId, jobPosition, createdAt, averageScore }) => ({
      mockId,
      jobPosition,
      createdAt,
      averageScore: Math.round(averageScore * 10) / 10,
    })),
  })
}
