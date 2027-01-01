'use client'

import React, { useState, useEffect, useRef } from 'react'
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
import { WithdrawalGateModal } from '@/components/WithdrawalGateModal'

const DAILY_LIMIT = 300000
const MINING_INCREMENT = 3000
const MINING_INTERVAL_MS = 400

function getDayKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function parseNonNegativeNumber(raw: string | null): number {
  if (!raw) return 0
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export default function DashboardPage() {
  const router = useRouter()
  const [balance, setBalance] = useState<number>(0)
  const [showBalance, setShowBalance] = useState<boolean>(true)
  const [fullName, setFullName] = useState<string>('User')

  // Mining States
  const [isMining, setIsMining] = useState(false)
  const [minedAmount, setMinedAmount] = useState(0)
  const [isCompleted, setIsCompleted] = useState(false)

  const minedAmountRef = useRef(0)
  const balanceRef = useRef(0)
  const activeDayRef = useRef(getDayKey())

  useEffect(() => {
    minedAmountRef.current = minedAmount
  }, [minedAmount])

  useEffect(() => {
    balanceRef.current = balance
  }, [balance])

  // Device-only hydration (never fetches balance/mining from Supabase or another device)
  useEffect(() => {
    if (typeof window === 'undefined') return

    const todayKey = getDayKey()
    activeDayRef.current = todayKey

    const storedName =
      sessionStorage.getItem('signupFullName') ||
      localStorage.getItem('signupFullName') ||
      localStorage.getItem('userName')
    if (storedName) setFullName(storedName)

    const storedBalance = parseNonNegativeNumber(
      localStorage.getItem('user_available_balance')
    )
    setBalance(storedBalance)
    balanceRef.current = storedBalance

    const storedDay = localStorage.getItem('miningDayKey')
    if (storedDay !== todayKey) {
      localStorage.setItem('miningDayKey', todayKey)
      localStorage.setItem('minedToday', '0')
      localStorage.setItem('miningCompleted', 'false')
      localStorage.setItem('withdrawalGateActive', 'false')
      setMinedAmount(0)
      minedAmountRef.current = 0
      setIsCompleted(false)
      return
    }

    const clampedMined = Math.min(
      DAILY_LIMIT,
      parseNonNegativeNumber(localStorage.getItem('minedToday'))
    )
    const completed =
      localStorage.getItem('miningCompleted') === 'true' ||
      clampedMined >= DAILY_LIMIT

    setMinedAmount(clampedMined)
    minedAmountRef.current = clampedMined
    setIsCompleted(completed)
    localStorage.setItem('minedToday', String(clampedMined))
    localStorage.setItem('miningCompleted', String(completed))
    localStorage.setItem('withdrawalGateActive', 'false')
  }, [])

  // Mining loop (strictly capped at 300,000/day, persisted locally on every tick)
  useEffect(() => {
    if (!isMining || isCompleted) return

    const interval = setInterval(() => {
      const todayKey = getDayKey()

      if (activeDayRef.current !== todayKey) {
        activeDayRef.current = todayKey
        minedAmountRef.current = 0
        setMinedAmount(0)
        setIsCompleted(false)
        localStorage.setItem('miningDayKey', todayKey)
        localStorage.setItem('minedToday', '0')
        localStorage.setItem('miningCompleted', 'false')
      }

      const prev = Math.min(DAILY_LIMIT, Math.max(0, minedAmountRef.current))
      if (prev >= DAILY_LIMIT) {
        setIsMining(false)
        setIsCompleted(true)
        localStorage.setItem('miningCompleted', 'true')
        return
      }

      const applied = Math.min(MINING_INCREMENT, DAILY_LIMIT - prev)
      const nextMined = prev + applied
      const nextBalance = balanceRef.current + applied

      minedAmountRef.current = nextMined
      setMinedAmount(nextMined)
      localStorage.setItem('miningDayKey', todayKey)
      localStorage.setItem('minedToday', String(nextMined))

      balanceRef.current = nextBalance
      setBalance(nextBalance)
      localStorage.setItem('user_available_balance', String(nextBalance))

      if (nextMined >= DAILY_LIMIT) {
        setIsMining(false)
        setIsCompleted(true)
        localStorage.setItem('miningCompleted', 'true')
        localStorage.setItem('withdrawalGateActive', 'false')
      }
    }, MINING_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [isMining, isCompleted])

  const startMining = () => {
    const todayKey = getDayKey()
    if (activeDayRef.current !== todayKey) {
      activeDayRef.current = todayKey
      minedAmountRef.current = 0
      setMinedAmount(0)
      setIsCompleted(false)
      localStorage.setItem('miningDayKey', todayKey)
      localStorage.setItem('minedToday', '0')
      localStorage.setItem('miningCompleted', 'false')
    }

    if (isCompleted || minedAmountRef.current >= DAILY_LIMIT) {
      setIsCompleted(true)
      setIsMining(false)
      return
    }

    setIsMining(true)
  }

  const progressPercentage = Math.min(100, (minedAmount / DAILY_LIMIT) * 100)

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
              className="bg-sky-400 hover:bg-sky-500 text-white p-3 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm transition aspect-square"
            >
              <Headphones className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-bold">SUPPORT</span>
            </button>

            <button
              onClick={() => router.push('/betting')}
              className="bg-indigo-500 hover:bg-indigo-600 text-white p-3 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm transition aspect-square"
            >
              <Gamepad2 className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-bold">BETTING</span>
            </button>

            <button
              onClick={() => router.push('/electricity')}
              className="bg-stone-600 hover:bg-stone-700 text-white p-3 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm transition aspect-square"
            >
              <Zap className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-bold leading-tight">ELECTRICITY</span>
            </button>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl h-28 w-full shadow-inner flex items-center justify-center text-white/50 font-medium text-sm">
          Quick Service Hub
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-black border-t border-white/10 z-50">
        <div className="max-w-md mx-auto px-4 py-2 flex items-center justify-between">
          <button
            onClick={() => router.push('/calendar')}
            className="flex flex-col items-center text-white/60 hover:text-white transition"
          >
            <Calendar className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium">Calendar</span>
          </button>

          <button
            onClick={() => router.push('/social')}
            className="flex flex-col items-center text-white/60 hover:text-white transition"
          >
            <Users className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium">Social</span>
          </button>

          <button
            onClick={() => router.push('/dashboard')}
            className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center shadow-2xl -mt-4 border-4 border-black hover:scale-105 transition-all"
          >
            <Plus className="w-6 h-6" />
          </button>

          <button
            onClick={() => router.push('/support')}
            className="flex flex-col items-center text-white/60 hover:text-white transition"
          >
            <HelpCircle className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium">Support</span>
          </button>

          <button
            onClick={() => router.push('/profile')}
            className="flex flex-col items-center text-white/60 hover:text-white transition"
          >
            <User className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium">Profile</span>
          </button>
        </div>
      </nav>

      <WithdrawalGateModal
        open={false}
        balance={`₦${balance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`}
        withdrawHref="/withdraw"
        payflexHref="/buy-payflex-code"
      />
    </div>
  )
}

function PhoneIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}
