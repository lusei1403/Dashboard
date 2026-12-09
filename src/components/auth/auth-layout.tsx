export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-5 pt-safe pb-safe">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-14 rounded-2xl shadow-sm" />
          <h1 className="text-2xl font-semibold tracking-tight">Mein Dashboard</h1>
        </div>
        {children}
      </div>
    </div>
  );
}
