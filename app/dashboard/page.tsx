'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { 
  Wallet, 
  ArrowUpRight, 
  ArrowDownLeft, 
  History, 
  Settings, 
  LogOut, 
  ShieldCheck, 
  Bell, 
  Search, 
  Menu, 
  X, 
  CreditCard, 
  Smartphone, 
  Zap, 
  HelpCircle,
  Lock
} from 'lucide-react'
import { createClient } from '@supabase/supabase-js'

export default function DashboardPage() {
  const router = useRouter()
  const [balance, setBalance] = useState('0.00')
  const [loading, setLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const checkUser = async () => {
      setLoading(false)
    }
    checkUser()
  }, [router])

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 p-2 rounded-xl text-white font-bold">
              <Wallet className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">BluePay</span>
          </div>

          <div className="hidden md:flex items-center space-x-6">
            <span className="text-sm text-slate-400">Welcome back</span>
            <button 
              onClick={async () => {
                const supabase = createClient(
                  process.env.NEXT_PUBLIC_SUPABASE_URL!,
                  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
                )
                await supabase.auth.signOut()
                router.push('/')
              }}
              className="flex items-center space-x-2 text-sm text-red-400 hover:text-red-300 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>

          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden text-slate-400 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Main Dashboard Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Balance Card Section */}
        <div className="bg-gradient-to-br from-blue-900/40 via-slate-900 to-slate-900 border border-blue-500/20 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-blue-400 uppercase tracking-wider">Total Balance</p>
              <h1 className="text-4xl sm:text-5xl font-extrabold mt-2 tracking-tight">
                ${balance} <span className="text-lg font-normal text-slate-400">USD</span>
              </h1>
            </div>
            
            <div className="flex items-center space-x-3">
              <button className="flex-1 sm:flex-none flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white px-5 py-3 rounded-xl font-medium transition-all shadow-lg shadow-blue-600/20">
                <ArrowUpRight className="w-4 h-4" />
                <span>Send</span>
              </button>
              <button className="flex-1 sm:flex-none flex items-center justify-center space-x-2 bg-slate-800 hover:bg-slate-700 text-white px-5 py-3 rounded-xl font-medium border border-slate-700 transition-all">
                <ArrowDownLeft className="w-4 h-4" />
                <span>Add Funds</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Actions / Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all cursor-pointer">
            <div className="bg-blue-500/10 text-blue-400 w-10 h-10 rounded-xl flex items-center justify-center mb-4">
              <Smartphone className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-slate-200">Airtime & Data</h3>
            <p className="text-sm text-slate-400 mt-1">Top up mobile lines instantly</p>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all cursor-pointer">
            <div className="bg-emerald-500/10 text-emerald-400 w-10 h-10 rounded-xl flex items-center justify-center mb-4">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-slate-200">Utility Bills</h3>
            <p className="text-sm text-slate-400 mt-1">Pay electricity and subscriptions</p>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all cursor-pointer">
            <div className="bg-purple-500/10 text-purple-400 w-10 h-10 rounded-xl flex items-center justify-center mb-4">
              <CreditCard className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-slate-200">Virtual Cards</h3>
            <p className="text-sm text-slate-400 mt-1">Create online dollar cards</p>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all cursor-pointer">
            <div className="bg-amber-500/10 text-amber-400 w-10 h-10 rounded-xl flex items-center justify-center mb-4">
              <History className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-slate-200">History</h3>
            <p className="text-sm text-slate-400 mt-1">View past transactions</p>
          </div>
        </div>
      </main>
    </div>
  )
}
