import type { ReactNode } from 'react'

import logo from '../favicon.svg'
import { BackendStatus } from '../layout/BackendStatus'
import { DemoBanner } from '../layout/DemoBanner'

export function AuthLayout({ title, children, footer }: { title: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <title>{`${title} · ServicePulse`}</title>
      <DemoBanner />
      <main className="m-auto w-full max-w-sm px-4 py-10">
        <div className="mb-6 flex items-center gap-2.5 text-lg font-semibold">
          <img src={logo} alt="" className="size-8" />
          ServicePulse
        </div>
        <div className="rounded-lg border border-line bg-surface p-6">
          <h1 className="mb-4 text-xl font-semibold">{title}</h1>
          {children}
        </div>
        <p className="mt-4 text-center text-muted">{footer}</p>
        <div className="mt-4 flex justify-center">
          <BackendStatus />
        </div>
      </main>
    </div>
  )
}
