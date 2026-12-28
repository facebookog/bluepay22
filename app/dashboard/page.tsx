
'use client'

import React, { useState, useEffect } from 'react'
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

export default function DashboardPage() {
  const router = useRouter()
  const [balance, setBalance] = useState<number>(0)
  const [showBalance, setShowBalance] = useState<boolean>(true)
  const [fullName, setFullName] = useState<string>('User')
  const [mustWithdraw, setMustWithdraw] = useState<boolean>(false)

  // Mining States
  const [isMining, setIsMining] = useState(false)
  const [minedAmount, setMinedAmount] = useState(0)
  const [isCompleted, setIsCompleted] = useState(false)
  const DAILY_LIMIT = 300000

  useEffect(() => {
    if (typeof window === 'undefined') return

    const evaluateGate = (currentBalance: number) => {
      const today = getDayKey()
      const lastLoginDay = localStorage.getItem('lastLoginDay')
      const lastWithdrawDay = localStorage.getItem('lastWithdrawDay')
      const pendingGate = localStorage.getItem('withdrawalGateActive') === 'true'

      const isNextDayLogin = Boolean(lastLoginDay && lastLoginDay !== today)
      const withdrewSinceLastLogin = Boolean(
        lastWithdrawDay && lastLoginDay && lastWithdrawDay >= lastLoginDay
      )

      if (
        currentBalance > 0 &&
        (pendingGate || (isNextDayLogin && !withdrewSinceLastLogin))
      ) {
        localStorage.setItem('withdrawalGateActive', 'true')
        setMustWithdraw(true)
      } else {
        if (currentBalance <= 0) {
          localStorage.setItem('withdrawalGateActive', 'false')
        }
        setMustWithdraw(false)
      }

      localStorage.setItem('lastLoginDay', today)
    }

    let initialBalance = 0
    const syncBalance = () => {
      const storedBalance = localStorage.getItem('user_available_balance')
      let parsedBalance = 0
      if (storedBalance === null || isNaN(parseFloat(storedBalance))) {
        localStorage.setItem('user_available_balance', '0')
        parsedBalance = 0
      } else {
        parsedBalance = parseFloat(storedBalance)
      }
      initialBalance = parsedBalance
      setBalance(parsedBalance)
      evaluateGate(parsedBalance)
    }
    syncBalance()

    window.addEventListener('storage', syncBalance)

    const lastMiningDate = localStorage.getItem('lastMiningDate')
    const todayStr = new Date().toDateString()
    if (lastMiningDate !== todayStr) {
      localStorage.setItem('lastMiningDate', todayStr)
      localStorage.setItem('minedToday', '0')
      localStorage.setItem('miningCompleted', 'false')
    }

    const savedProgress = localStorage.getItem('minedToday')
    const savedStatus = localStorage.getItem('miningCompleted')
    if (savedProgress) setMinedAmount(parseFloat(savedProgress))
    if (savedStatus === 'true') setIsCompleted(true)

    const loadUser = async () => {
      try {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        )
        const {
          data: { session },
        } = await supabase.auth.getSession()

        if (session?.access_token) {
          const res = await fetch('/api/gate-status', {            headers: { Authorization: `Bearer ${session.access_token}` },
          })
          if (res.ok) {
            const g = await res.json()
            const b = Number(g.balance ?? initialBalance)
            setBalance(b)
            localStorage.setItem('user_available_balance', String(b))
            localStorage.setItem('withdrawalGateActive', String(Boolean(g.mustWithdraw)))
            setMustWithdraw(Boolean(g.mustWithdraw))
          }
        }
