'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Bell,
  Eye,
  EyeOff,
  Headphones,
  Gamepad2,
  Zap,
  Calendar,
  Users,
  HelpCircle,
  User,
  Plus,
  CreditCard,
  Wifi,
  Play,
  CheckCircle2,
} from 'lucide-react'
import { createClient } from '@supabase/supabase-js'
import { WithdrawalGateModal } from '@/components/WithdrawalGateModal'
import { getDayKey } from '@/lib/withdrawalGate'

const DAILY_LIMIT = 300000

function shouldBlockWithdrawal(
  balance: number,
  lastMiningDay: string | null | undefined,
  today: string = getDayKey()
): boolean {
  if (balance >= DAILY_LIMIT) return true
  if (balance > 0 && Boolean(lastMiningDay) && lastMiningDay! < today) return true
  return false
}

export default function DashboardPage() {
  const router = useRouter()
  const [balance, setBalance] = useState<number>(0)
  const [isHydrating, setIsHydrating] = useState<boolean>(false)
  const [showBalance, setShowBalance] = useState<boolean>(true)
  const [fullName, setFullName] = useState<string>('User')
  const [mustWithdraw, setMustWithdraw] = useState<boolean>(false)
  const [, setAccessToken] = useState<string | null>(null)

  // Mining States
  const [isMining, setIsMining] = useState(false)
  const [minedAmount, setMinedAmount] = useState(0)
  const [isCompleted, setIsCompleted] = useState(false)

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  if (!supabaseRef.current && typeof window !== 'undefined') {
    supabaseRef.current = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  }

  const syncBufferRef = useRef(0)
  const isSyncingRef = useRef(false)
  const accessTokenRef = useRef<string | null>(null)
  const minedAmountRef = useRef(0)
  const balanceRef = useRef(0)
  const lastMiningDayRef = useRef<string | null>(null)

  useEffect(() => {
    minedAmountRef.current = minedAmount
  }, [minedAmount])

  useEffect(() => {
    balanceRef.current = balance
  }, [balance])

  const applyServerSnapshot = useCallback((g: Record<string, unknown>) => {
    const today = getDayKey()
    const rawBalance = g.balance ?? g.user_available_balance
    const rawMined = g.minedToday ?? g.mined_today
    const rawCompleted = g.miningCompleted ?? g.mining_completed
    const rawLastMiningDay = g.lastMiningDay ?? g.last_mining_day

    const nextBalance =
      rawBalance !== undefined && rawBalance !== null
        ? Number(rawBalance)
        : balanceRef.current
    const nextMined =
      rawMined !== undefined && rawMined !== null
        ? Number(rawMined)
        : minedAmountRef.current
    const nextCompleted = Boolean(rawCompleted)
    const nextLastMiningDay =
      typeof rawLastMiningDay === 'string' && rawLastMiningDay
        ? rawLastMiningDay
        : lastMiningDayRef.current

    const safeBalance = Number.isFinite(nextBalance) ? nextBalance : 0
    const safeMined = Number.isFinite(nextMined) ? nextMined : 0

    const serverMustWithdraw =
      typeof g.mustWithdraw === 'boolean'
        ? g.mustWithdraw
        : typeof g.withdrawal_gate_active === 'boolean'
          ? g.withdrawal_gate_active
          : null

    const nextGate =
      serverMustWithdraw !== null
        ? serverMustWithdraw || shouldBlockWithdrawal(safeBalance, nextLastMiningDay, today)
        : shouldBlockWithdrawal(safeBalance, nextLastMiningDay, today)

    setBalance(safeBalance)
    balanceRef.current = safeBalance
    setMinedAmount(safeMined)
    minedAmountRef.current = safeMined
    lastMiningDayRef.current = nextLastMiningDay
    setIsCompleted(nextCompleted)
    setMustWithdraw(nextGate)

    const nameFromServer =
      (typeof g.fullName === 'string' && g.fullName) ||
      (typeof g.full_name === 'string' && g.full_name)
    if (nameFromServer) setFullName(nameFromServer)

    if (typeof window !== 'undefined') {
      localStorage.setItem('user_available_balance', String(safeBalance))
      localStorage.setItem('minedToday', String(safeMined))
      localStorage.setItem('miningCompleted', String(nextCompleted))
      localStorage.setItem('withdrawalGateActive', String(nextGate))
      localStorage.setItem('lastLoginDay', today)
      if (nextLastMiningDay) {
        localStorage.setItem('lastMiningDay', nextLastMiningDay)
      }
      localStorage.setItem('lastMiningDate', new Date().toDateString())
    }
  }, [])

  const syncMiningChunk = useCallback(
    async (increment: number) => {
      let token = accessTokenRef.current
      if (!token && supabaseRef.current) {
        const { data } = await supabaseRef.current.auth.getSession()
        token = data.session?.access_token ?? null
        if (token) {
          setAccessToken(token)
          accessTokenRef.current = token
        }
      }

      if (!token || isSyncingRef.current || increment <= 0) {
        if (increment > 0) syncBufferRef.current += increment
        return
      }

      isSyncingRef.current = true
      try {
        let res = await fetch('/api/mining/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ increment }),
        })

        if (res.status === 401 && supabaseRef.current) {
          const { data } = await supabaseRef.current.auth.refreshSession()
          const refreshed = data.session?.access_token
          if (refreshed) {
            setAccessToken(refreshed)
            accessTokenRef.current = refreshed
            res = await fetch('/api/mining/sync', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${refreshed}`,
              },
              body: JSON.stringify({ increment }),
            })
          }
        }

        if (!res.ok) {
          syncBufferRef.current += increment
          return
        }

        const data = await res.json()
        const today = getDayKey()
        const updatedLastMiningDay =
          typeof data.lastMiningDay === 'string'
            ? data.lastMiningDay
            : typeof data.last_mining_day === 'string'
              ? data.last_mining_day
              : today
        lastMiningDayRef.current = updatedLastMiningDay

        applyServerSnapshot({
          ...data,
          lastMiningDay: updatedLastMiningDay,
        })

        const updatedBalance = Number(data.balance ?? balance
