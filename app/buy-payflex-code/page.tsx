'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Copy,
  CheckCircle2,
  Building2,
  UploadCloud,
  FileCheck,
  AlertTriangle,
  Volume2,
  Home,
  Loader2,
  Check,
  ArrowRight,
} from 'lucide-react'

const VALID_PAYFLEX_CODE = '06KP-2679-ACTIVATE-19'

export default function BuyPayFlexCodePage() {
  const router = useRouter()
  const [showWarningModal, setShowWarningModal] = useState(true)
  const [copiedAccount, setCopiedAccount] = useState(false)
  const [receiptImage, setReceiptImage] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // Verification states
  const [isVerifying, setIsVerifying] = useState(false)
  const [countdown, setCountdown] = useState(10)
  const [showConfirmedNotice, setShowConfirmedNotice] = useState(false)
  const [payflexCode] = useState(VALID_PAYFLEX_CODE)
  const [copiedCode, setCopiedCode] = useState(false)

  // Updated Renmoney MFB Details
  const MANUAL_BANK = {
    bankName: 'CARBON BANK',
    accountNumber: '4240266787',
    accountName: 'AKINBUSUYI BLESSING',
    PayFlexCodeRate: '₦17,500 for the PayFlex code',
  }

  // Handle 10-second timer -> Payment Confirmed + PayFlex Code
  useEffect(() => {
    let timer: NodeJS.Timeout
    if (isVerifying && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown((prev) => prev - 1)
      }, 1000)
    } else if (isVerifying && countdown === 0) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('payflex_generated_code', VALID_PAYFLEX_CODE)
      }
      setIsVerifying(false)
      setShowConfirmedNotice(true)
    }
    return () => clearTimeout(timer)
  }, [isVerifying, countdown])

  const handleCopy = (text: string, type: 'account' | 'code') => {
    navigator.clipboard.writeText(text)
    if (type === 'account') {
      setCopiedAccount(true)
      setTimeout(() => setCopiedAccount(false), 2000)
    } else {
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setReceiptImage(file)
      setPreviewUrl(URL.createObjectURL(file))
    }
  }

  const handlePlayWarning = () => {
    if ('speechSynthesis' in window) {
      const speech = new SpeechSynthesisUtterance(
        'Please DO NOT use OPay to make payments. These transactions may not be processed correctly. Use other banks for successful transfers.'
      )
      speech.rate = 0.9
      window.speechSynthesis.speak(speech)
    } else {
      alert('Audio warning is not supported on this device.')
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!receiptImage) {
      alert('Please upload your payment receipt before submitting.')
      return
    }

    // Start 10-second verification simulation
    setCountdown(10)
    setIsVerifying(true)
    setShowConfirmedNotice(false)
  }

  return (
    <div className="min-h-screen bg-[#121212] text-white pb-16 relative">
      {/* 1. OPay Warning Modal */}
      {showWarningModal && !isVerifying && !showConfirmedNotice && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-[#181818] border border-[#2a2a2a] rounded-2xl p-4 max-w-xs w-full shadow-2xl text-center space-y-3">
            <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7 text-amber-500" />
            </div>

            <h2 className="text-lg font-bold text-red-500">Important Notice</h2>

            <p className="text-xs text-white/70 font-medium leading-relaxed">
              Please <strong className="text-white">DO NOT use OPay</strong> to make payments.
              These transactions may not be processed correctly.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={handlePlayWarning}
                className="flex-1 bg-blue-600 text-white text-xs font-semibold py-2 px-1.5 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-1 shadow-sm"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Play
              </button>

              <button
                onClick={() => setShowWarningModal(false)}
                className="flex-1 bg-[#00B67A] text-black text-xs font-semibold py-2 px-1.5 rounded-lg hover:bg-[#00a36d] transition shadow-sm"
              >
                Understand
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Verifying Payment Loading Modal (10 Seconds Countdown) */}
      {isVerifying && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-[#181818] border border-[#2a2a2a] rounded-2xl p-6 max-w-xs w-full shadow-2xl text-center space-y-4">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <Loader2 className="w-16 h-16 text-[#00B67A] animate-spin" />
              <span className="absolute font-bold text-[#00B67A] text-base">{countdown}s</span>
            </div>

            <h2 className="text-lg font-bold text-white">Verifying Payment...</h2>

            <p className="text-xs text-white/60 font-medium leading-relaxed">
              Please wait while our system checks your transfer receipt confirmation ({countdown} seconds remaining).
            </p>
          </div>
        </div>
      )}

      {/* 3. Payment Received Successfully Modal after 10 seconds */}
      {showConfirmedNotice && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181818] border border-[#2a2a2a] rounded-2xl p-5 max-w-sm w-full shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-[#00B67A]/20 border border-[#00B67A]/40 rounded-xl flex items-center justify-center mx-auto">
              <Check className="w-6 h-6 text-[#00B67A]" />
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white">Payment Received Successfully!</h2>
              <p className="text-xs text-white/70 font-medium leading-relaxed">
                Here is your PayFlex Code. Copy it and paste it into your withdrawal page to proceed:
              </p>
            </div>

            <div className="bg-[#121212] border border-[#2a2a2a] rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-sm text-white tracking-wider truncate">
                {payflexCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(payflexCode, 'code')}
                className="p-2 bg-[#00B67A] hover:bg-[#00a36d] text-black rounded-lg transition shrink-0"
                aria-label="Copy PayFlex Code"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={() => router.push('/withdraw')}
                className="w-full bg-[#00B67A] hover:bg-[#00a36d] text-black text-xs font-bold py-3 px-3 rounded-xl flex items-center justify-center gap-2 transition shadow-sm"
              >
                <span>Proceed to Withdrawal</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => router.push('/dashboard')}
                className="w-full bg-[#222222] hover:bg-[#2c2c2c] text-white/85 hover:text-white text-xs font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 transition border border-[#2a2a2a]"
              >
                <Home className="w-4 h-4 text-white/70" />
                Go to Homepage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#181818] border-b border-[#2a2a2a] py-2.5 px-3">
        <div className="flex items-center justify-between">
        <button onClick={() => router.back()} className="p-1 text-white/80 hover:text-white">

