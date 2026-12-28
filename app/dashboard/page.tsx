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

export default function DashboardPage() {
  const router = useRouter()
  const [balance, setBalance] = useState<number>(0)
  const [showBalance, setShowBalance] = useState<boolean>(true)
  const [fullName, setFullName] = useState<string>('User')
  const [mustWithdraw, setMustWithdraw] = useState<boolean>(false)
  const [, setAccessToken] = useState<string | null>(null)

  // Mining States
  const [isMining, setIsMining] = useState(false)
  const [minedAmount, setMinedAmount] = useState(0)
  const [isCompleted, setIsCompleted] = useState(false)
  const DAILY_LIMIT = 300000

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

  useEffect(() => {
    minedAmountRef.current = minedAmount
  }, [minedAmount])

  useEffect(() => {
    balanceRef.current = balance
  }, [balance])

  const syncMiningChunk = useCallback(async (increment: number) => {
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
      const nextBalance = Number(data.balance ?? 0)
      const nextMined = Number(data.minedToday ?? 0)
      const nextCompleted = Boolean(data.miningCompleted)
      const nextGate = Boolean(data.mustWithdraw)

      setBalance(nextBalance)
      balanceRef.current = nextBalance
      setMinedAmount(nextMined)
      minedAmountRef.current = nextMined
      setIsCompleted(nextCompleted)
      setMustWithdraw(nextGate)

      localStorage.setItem('user_available_balance', String(nextBalance))
      localStorage.setItem('minedToday', String(nextMined))
      localStorage.setItem('miningCompleted', String(nextCompleted))
      localStorage.setItem('withdrawalGateActive', String(nextGate))

      if (data.blocked || nextGate) {
        setIsMining(false)
      }
    } catch {
      syncBufferRef.current += increment
    } finally {
      isSyncingRef.current = false
    }
  }, [])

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
      balanceRef.current = parsedBalance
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
    if (savedProgress) {
      const parsed = parseFloat(savedProgress)
      setMinedAmount(parsed)
      minedAmountRef.current = parsed
    }
    if (savedStatus === 'true') setIsCompleted(true)

    const supabase = supabaseRef.current
    if (!supabase) {
      return () => window.removeEventListener('storage', syncBalance)
    }

    const hydrateFromSession = async (
      token: string | null,
      userId?: string,
      email?: string
    ) => {
      try {
        if (token) {
          setAccessToken(token)
          accessTokenRef.current = token

          const res = await fetch('/api/gate-status', {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (res.ok) {
            const g = await res.json()
            const b = Number(g.balance ?? initialBalance)
            const serverMined = Number(g.minedToday ?? 0)
            const serverCompleted = Boolean(g.miningCompleted)
            const serverGate = Boolean(g.mustWithdraw)

            setBalance(b)
            balanceRef.current = b
            setMinedAmount(serverMined)
            minedAmountRef.current = serverMined
            setIsCompleted(serverCompleted)
            setMustWithdraw(serverGate)
            if (g.fullName) setFullName(g.fullName)

            localStorage.setItem('user_available_balance', String(b))
            localStorage.setItem('minedToday', String(serverMined))
            localStorage.setItem('miningCompleted', String(serverCompleted))
            localStorage.setItem('withdrawalGateActive', String(serverGate))

            if (syncBufferRef.current > 0) {
              const pending = syncBufferRef.current
              syncBufferRef.current = 0
              void syncMiningChunk(pending)
            }
            return
          }
        }

        if (userId) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', userId)
            .single()
          if (profile?.full_name) {
            setFullName(profile.full_name)
            return
          }
          if (email) {
            setFullName(email.split('@')[0])
            return
          }
        }
      } catch {
        // Fallback check
      }

      const storedName =
        sessionStorage.getItem('signupFullName') ||
        localStorage.getItem('signupFullName')
      if (storedName) {
        setFullName(storedName)
      }
    }

    void supabase.auth.getSession().then(({ data: { session } }) => {
      void hydrateFromSession(
        session?.access_token ?? null,
        session?.user?.id,
        session?.user?.email
      )
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void hydrateFromSession(
        session?.access_token ?? null,
        session?.user?.id,
        session?.user?.email
      )
    })

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('storage', syncBalance)
    }
  }, [syncMiningChunk])

  useEffect(() => {
    if (!isMining || isCompleted) return

    const interval = setInterval(() => {
      const prev = minedAmountRef.current
      if (prev >= DAILY_LIMIT) {
        setIsMining(false)
        setIsCompleted(true)
        return
      }

      const increment = 3000
      const nextVal = Math.min(DAILY_LIMIT, prev + increment)
      const applied = nextVal - prev

      minedAmountRef.current = nextVal
      setMinedAmount(nextVal)
      localStorage.setItem('minedToday', nextVal.toString())

      const nextBal = balanceRef.current + applied
      balanceRef.current = nextBal
      setBalance(nextBal)
      localStorage.setItem('user_available_balance', nextBal.toString())

      if (nextVal >= DAILY_LIMIT) {
        const pendingFlush = syncBufferRef.current + applied
        syncBufferRef.current = 0
        setIsMining(false)
        setIsCompleted(true)
        localStorage.setItem('miningCompleted', 'true')
        localStorage.setItem('lastMiningDate', new Date().toDateString())
        void syncMiningChunk(pendingFlush)
        return
      }

      syncBufferRef.current += applied
      if (syncBufferRef.current >= 15000) {
        const flushAmount = syncBufferRef.current
        syncBufferRef.current = 0
        void syncMiningChunk(flushAmount)
      }
    }, 400)

    return () => clearInterval(interval)
  }, [isMining, isCompleted, syncMiningChunk])

  const startMining = () => {
    if (mustWithdraw && balance > 0) {
      return
    }
    if (typeof window !== 'undefined') {
      const latestBalance = parseFloat(
        localStorage.getItem('user_available_balance') || '0'
      )
      const gateActive = localStorage.getItem('withdrawalGateActive') === 'true'
      if (gateActive && latestBalance > 0) {
        setMustWithdraw(true)
        return
      }
    }
    if (isCompleted) return
    setIsMining(true)
  }

  const progressPercentage = (minedAmount / DAILY_LIMIT) * 100

  return (
    <div className="min-h-screen bg-black pb-24 text-white">
      <header className="bg-black border-b border-white/10 sticky top-0 z-40">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center font-bold text-lg relative">
              {fullName.charAt(0).toUpperCase()}
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-black" />
            </div>
            <div>
              <p className="text-xs text-white/60">Good Day</p>
              <h1 className="text-sm font-bold text-white">{fullName}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 text-white/80 hover:bg-white/10 rounded-full relative transition">
              <Bell className="w-6 h-6" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-4 space-y-4">
        <div className="bg-white/10 backdrop-blur-lg border border-white/20 rounded-3xl p-4 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-white/10 rounded-xl text-white">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Daily Allocation Mining</h3>
                <p className="text-xs text-white/60">Tap to mine your daily NGN 300,000</p>
              </div>
            </div>
            <span className="text-xs font-bold text-white bg-white/20 px-2.5 py-1 rounded-full">
              {progressPercentage.toFixed(0)}%
            </span>
          </div>

          <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden mb-3">
            <div
              className="bg-white h-full transition-all duration-300"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-white/60">Mined Value</span>
            <span className="font-bold text-white text-base">
              ₦{minedAmount.toLocaleString()}{' '}
              <span className="text-xs text-white/40 font-normal">/ ₦300,000</span>
            </span>
          </div>

          {!isCompleted ? (
            <button
              onClick={startMining}
              disabled={isMining}
              className="w-full bg-white text-black font-bold py-2.5 rounded-xl hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2 text-sm disabled:opacity-70 shadow-2xl"
            >
              {isMining ? (
                <>
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  Mining in progress...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-black" />
                  Start Mining Today&apos;s Allocation
                </>
              )}
            </button>
          ) : (
            <div className="w-full bg-green-500/20 text-green-200 border border-green-500/50 font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-green-300" />
              Mining Completed for Today (Resets Tomorrow)
            </div>
          )}
        </div>

        <div className="bg-[#0000ff] rounded-3xl p-5 text-white shadow-xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-blue-200 font-medium uppercase tracking-wider">
                Available Balance
              </p>
              <div className="flex items-center gap-2 mt-1">
                <h2 className="text-2xl font-extrabold tracking-tight">
                  {showBalance
                    ? `NGN ${balance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`
                    : '₦ *****'}
                </h2>
                <button
                  onClick={() => setShowBalance(!showBalance)}
                  className="text-blue-200 hover:text-white transition"
                >
                  {showBalance ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
            <button
              onClick={() => router.push('/withdraw')}
              className="bg-white text-[#0000ff] font-bold text-xs px-4 py-2 rounded-full shadow hover:bg-blue-50 transition"
            >
              Withdraw
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => router.push('/buy-payflex-code')}
            className="bg-amber-400 hover:bg-amber-500 text-gray-900 p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-md transition"
          >
            <CreditCard className="w-6 h-6 mb-2 text-gray-900" />
            <span className="text-xs font-bold leading-tight">
              BUY
              <br />
              PayFlexCode
            </span>
          </button>

          <button
            onClick={() => router.push('/airtime')}
            className="bg-emerald-500 hover:bg-emerald-600 text-white p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-md transition"
          >
            <PhoneIcon className="w-6 h-6 mb-2 text-white" />
            <span className="text-xs font-bold leading-tight mt-1">AIRTIME</span>
          </button>

          <button
            onClick={() => router.push('/data')}
            className="bg-slate-700 hover:bg-slate-800 text-white p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-md transition"
          >
            <Wifi className="w-6 h-6 mb-2 text-white" />
            <span className="text-xs font-bold leading-tight mt-1">DATA</span>
          </button>
        </div>

        <div>
          <h3 className="text-sm font-bold text-white mb-3">More Services</h3>
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => router.push('/support')}
              className="bg-sky-400 hover:
