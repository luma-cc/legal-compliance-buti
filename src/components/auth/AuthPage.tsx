import type { ReactNode } from 'react';

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-h-screen bg-background">
    <header className="flex h-12 items-center border-b px-4"><span className="font-display text-sm font-semibold text-primary">Butiá GG, Legal &amp; Compliance</span></header>
    <main className="mx-auto w-full max-w-sm px-5 py-16">
      <h1 className="font-display text-2xl font-semibold text-primary">{title}</h1>
      <div className="mt-7">{children}</div>
    </main>
  </div>;
}
