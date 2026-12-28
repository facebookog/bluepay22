import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { getServerDayKey } from '@/lib/serverDayKey'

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
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = getAuthedSupabase(token)
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select(
      'balance, last_login_day, last_withdrawal_day, withdrawal_gate_active'
    )
    .eq('id', user.id)
    .single()

  if (error || !profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  const today = getServerDayKey()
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

  await supabase
    .from('profiles')
    .update({
      last_login_day: today,
      withdrawal_gate_active: shouldGate,
    })
    .eq('id', user.id)

  return NextResponse.json({
    balance,
    mustWithdraw: shouldGate,
    dayKey: today,
  })
}
