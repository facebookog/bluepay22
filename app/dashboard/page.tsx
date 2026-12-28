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
