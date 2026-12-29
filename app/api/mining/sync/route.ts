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

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser(token)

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

  const dbClient = serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      })

  const { data, error } = await dbClient.rpc('apply_mining_chunk', {
    p_user_id: user.id,
    p_day_key: today,
    p_increment: requestedIncrement,
    p_daily_limit: DAILY_LIMIT,
  })

  if (error) {
    console.error('[mining/sync] RPC error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const row = Array.isArray(data) ? data[0] : data
  if (!row) {
    console.error('[mining/sync] RPC returned empty result for user:', user.id)
    return NextResponse.json(
      { error: 'Failed to sync mining (empty RPC result)' },
      { status: 500 }
    )
  }

  const balance = Number(row.balance ?? 0)
  const minedToday = Number(row.mined_today ?? 0)
  const miningCompleted =
    Boolean(row.mining_completed) || minedToday >= DAILY_LIMIT
  const rowDay =
    typeof row.last_mining_day === 'string' && row.last_mining_day
      ? row.last_mining_day
      : today

  const mustWithdraw =
    balance >= DAILY_LIMIT ||
    (balance > 0 && rowDay < today) ||
    Boolean(
      row.withdrawal_gate_active && (balance >= DAILY_LIMIT || rowDay < today)
    )

  return NextResponse.json({
    balance,
    minedToday,
    miningCompleted,
    mustWithdraw,
    blocked: mustWithdraw || miningCompleted,
    lastMiningDay: rowDay,
    dayKey: today,
  })
}
