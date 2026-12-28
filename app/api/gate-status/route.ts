import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { getServerDayKey } from '@/lib/serverDayKey'

const DAILY_LIMIT = 300000

function getAuthedSupabase(accessToken?: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    accessToken
      ? {
          global: {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        }
      : undefined
  )
}

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : undefined

  const cookieStore = await cookies()
  const cookieToken = cookieStore.get('sb-access-token')?.value
  const token = bearerToken || cookieToken

  if (!token) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const supabase = getAuthedSupabase(token)
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const today = getServerDayKey()
  const profileColumns =
    'id, email, full_name, balance, last_login_day, last_withdrawal_day, withdrawal_gate_active, mined_today, last_mining_day, mining_completed'

  let { data: profile, error } = await supabase
    .from('profiles')
    .select(profileColumns)
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (!profile) {
    const fallbackName =
      user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'

    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        email: user.email ?? null,
        full_name: fallbackName,
        balance: 0,
        last_login_day: today,
        withdrawal_gate_active: false,
        mined_today: 0,
        last_mining_day: today,
        mining_completed: false,
      })
      .select(profileColumns)
      .single()

    if (insertError || !created) {
      return NextResponse.json(
        { error: insertError?.message || 'Profile not found' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      )
    }
    profile = created
  }

  const balance = Number(profile.balance || 0)
  const lastLoginDay = profile.last_login_day
  const lastWithdrawDay = profile.last_withdrawal_day

  const isNextDayLogin = Boolean(lastLoginDay && lastLoginDay !== today)
  const withdrewSinceLastLogin = Boolean(
    lastWithdrawDay && lastLoginDay && lastWithdrawDay >= lastLoginDay
  )

  const shouldGate =
    balance > 0 &&
    (Boolean(profile.withdrawal_gate_active) ||
      (isNextDayLogin && !withdrewSinceLastLogin))

  const hasMiningDay = Boolean(profile.last_mining_day)
  const isNewMiningDay = hasMiningDay && profile.last_mining_day !== today
  const minedToday = isNewMiningDay ? 0 : Number(profile.mined_today || 0)
  const miningCompleted = isNewMiningDay
    ? false
    : Boolean(profile.mining_completed) || minedToday >= DAILY_LIMIT

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      email: user.email ?? profile.email,
      last_login_day: today,
      withdrawal_gate_active: shouldGate,
      mined_today: minedToday,
      last_mining_day: hasMiningDay ? profile.last_mining_day : today,
      mining_completed: miningCompleted,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)

  if (updateError) {
    console.error('[gate-status] profile update failed:', updateError.message)
  }

  return NextResponse.json(
    {
      email: user.email ?? profile.email ?? null,
      fullName: profile.full_name || user.email?.split('@')[0] || 'User',
      balance,
      mustWithdraw: shouldGate,
      minedToday,
      miningCompleted,
      dayKey: today,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
