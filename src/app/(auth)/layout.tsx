import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-brand-50 to-white">
      <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
        <Logo />
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6">
        <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-float sm:p-8">{children}</div>
      </main>
    </div>
  );
}
