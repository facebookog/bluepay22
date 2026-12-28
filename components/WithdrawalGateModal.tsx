'use client'

import Link from 'next/link'

interface WithdrawalGateModalProps {
  open: boolean
  balance: string
  withdrawHref?: string
  payflexHref?: string
}

export function WithdrawalGateModal({
  open,
  balance,
  withdrawHref = '/withdraw',
  payflexHref = '/buy-payflex-code',
}: WithdrawalGateModalProps) {
  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdrawal-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#1a1c23] p-6 text-white shadow-2xl sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
          Action Required
        </p>
        <h2
          id="withdrawal-gate-title"
          className="mt-2 text-2xl font-bold"
        >
          Withdraw your balance to allocate today&apos;s 300k
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          You still have <span className="font-bold text-white">{balance}</span>{' '}
          from your previous session. Withdraw your balance first to unlock
          today&apos;s 300k allocation and other PayFlex services.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Link
            href={withdrawHref}
            className="w-full rounded-2xl bg-blue-600 px-5 py-3.5 text-center text-sm font-bold text-white transition hover:bg-blue-500"
          >
            Go to Withdrawal
          </Link>
          <Link
            href={payflexHref}
            className="w-full rounded-2xl border border-white/20 bg-white/10 px-5 py-3.5 text-center text-sm font-bold text-white transition hover:bg-white/15"
          >
            Buy Payflex Code
          </Link>
        </div>
      </div>
    </div>
  )
}
