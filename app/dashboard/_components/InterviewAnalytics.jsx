"use client"

import { useEffect, useState } from "react"
import { Award, BarChart3, TrendingDown } from "lucide-react"
import { toast } from "sonner"

function formatScore(score) {
  return score === null ? "—" : `${score.toFixed(1)}/10`
}

export default function InterviewAnalytics() {
  const [analytics, setAnalytics] = useState(null)

  useEffect(() => {
    let active = true
    fetch("/api/dashboard/analytics", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || "Unable to load interview analytics.")
        return result
      })
      .then((result) => {
        if (active && result.isSubscribed) setAnalytics(result)
      })
      .catch((error) => {
        if (active) toast.error(error.message || "Unable to load interview analytics.")
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!analytics?.expiresAt) return
    const expiresAt = new Date(analytics.expiresAt).getTime()
    if (!Number.isFinite(expiresAt)) return
    let timeoutId
    const refreshAtExpiry = () => {
      fetch("/api/dashboard/analytics", { cache: "no-store" })
        .then(async (response) => {
          const result = await response.json()
          if (!response.ok) throw new Error(result.error || "Unable to refresh interview analytics.")
          return result
        })
        .then((result) => setAnalytics(result.isSubscribed ? result : null))
        .catch((error) => {
          setAnalytics(null)
          toast.error(error.message || "Unable to refresh interview analytics.")
        })
    }
    const scheduleExpiryCheck = () => {
      const delay = expiresAt - Date.now() + 1000
      timeoutId = window.setTimeout(
        delay > 0 ? scheduleExpiryCheck : refreshAtExpiry,
        Math.max(0, Math.min(delay, 24 * 24 * 60 * 60 * 1000))
      )
    }
    scheduleExpiryCheck()

    return () => window.clearTimeout(timeoutId)
  }, [analytics?.expiresAt])

  if (!analytics) return null

  return (
    <section aria-labelledby="interview-analytics-title" className="mb-8 rounded-xl border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 id="interview-analytics-title" className="font-semibold">Performance analytics</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">A quick view of your scored practice sessions.</p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-right sm:gap-6">
          <div><p className="text-lg font-semibold tabular-nums">{analytics.completedInterviewCount}</p><p className="text-xs text-muted-foreground">Interviews</p></div>
          <div><p className="text-lg font-semibold tabular-nums">{analytics.answerCount}</p><p className="text-xs text-muted-foreground">Answers scored</p></div>
          <div><p className="text-lg font-semibold tabular-nums">{formatScore(analytics.averageScore)}</p><p className="text-xs text-muted-foreground">Average</p></div>
        </div>
      </div>

      {analytics.recentInterviews.length > 0 ? (
        <div className="mt-4 border-t pt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Recent interview scores</h3>
            <span className="text-xs text-muted-foreground">Average answer rating / 10</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {analytics.recentInterviews.map((interview) => (
              <div key={interview.mockId} className="min-w-0 rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted-foreground" title={interview.jobPosition}>{interview.jobPosition}</span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums">{formatScore(interview.averageScore)}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${interview.jobPosition}: ${formatScore(interview.averageScore)}`}>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, interview.averageScore * 10))}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{interview.createdAt || "Interview"}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { label: "Highest all-time", interview: analytics.highestInterview, Icon: Award, tone: "text-emerald-600 dark:text-emerald-400" },
              { label: "Lowest all-time", interview: analytics.lowestInterview, Icon: TrendingDown, tone: "text-amber-600 dark:text-amber-400" },
            ].map(({ label, interview, Icon, tone }) => interview && (
              <div key={label} className="flex min-w-0 items-center gap-3 rounded-lg bg-muted/50 px-3 py-2">
                <Icon className={`h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">{label}</p>
                  <p className="truncate text-[11px] text-muted-foreground" title={`${interview.jobPosition}${interview.createdAt ? ` · ${interview.createdAt}` : ""}`}>
                    {interview.jobPosition}{interview.createdAt ? ` · ${interview.createdAt}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{formatScore(interview.averageScore)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">Complete an interview and review your answers to start building your performance history.</p>
      )}
    </section>
  )
}
