import { NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/utils/server-user"
import { getActiveSubscription } from "@/utils/subscriptions"

export async function GET() {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const subscription = await getActiveSubscription(user.id)
  return NextResponse.json(subscription
    ? { isSubscribed: true, plan: subscription.plan, subscribedAt: subscription.createdAt, expiresAt: subscription.expiresAt }
    : { isSubscribed: false })
}
