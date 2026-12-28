import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getServerDayKey } from '@/lib/serverDayKey'

const DAILY_LIMIT = 300000
const DEFAULT_INCREMENT = 3000

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization')
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : undefined

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
    }
  )

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let requestedIncrement = DEFAULT_INCREMENT
  try {
    const body = await request.json()
    if (typeof body?.increment === 'number' && Number.isFinite(body.increment)) {
      requestedIncrement = Math.max(0, Math.min(body.increment, 30000))
    }
  } catch {
    // Use default increment
  }

  const today = getServerDayKey()

  const { data, error } = await supabase.rpc('apply_mining_chunk', {
    p_user_id: user.id,
    p_day_key: today,
    p_increment: requestedIncrement,
    p_daily_limit: DAILY_LIMIT,
  })

  if (error || !data || data.length === 0) {
    return NextResponse.json(
      { error: error?.message || 'Failed to sync mining' },
      { status: 500 }
    )
  }

  const row = data[0]

  return NextResponse.json({
    balance: Number(row.balance),
    minedToday: Number(row.mined_today),
    miningCompleted: Boolean(row.mining_completed),
    mustWithdraw: Boolean(row.withdrawal_gate_active),
    blocked: Boolean(row.blocked),
    dayKey: today,
  })
}
