"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import type { AuthState } from "@/app/(auth)/actions";

type Field = { name: string; label: string; type?: string; autoComplete?: string; required?: boolean; minLength?: number };

/** Isian dengan tombol lihat/sembunyikan untuk kata sandi. */
function Input({ f }: { f: Field }) {
  const [show, setShow] = useState(false);
  const secret = f.type === "password";
  return (
    <span className="relative mt-1 block">
      <input
        name={f.name}
        type={secret && show ? "text" : (f.type ?? "text")}
        autoComplete={f.autoComplete}
        required={f.required ?? true}
        minLength={f.minLength}
        className={`w-full rounded-xl border border-line px-3 py-3 text-base font-normal outline-none focus:border-brand-600 ${secret ? "pr-12" : ""}`}
      />
      {secret && (
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-ink"
        >
          {show ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
        </button>
      )}
    </span>
  );
}

export function AuthForm({
  action,
  fields,
  submitLabel,
  next,
  extra,
}: {
  action: (s: AuthState, f: FormData) => Promise<AuthState>;
  fields: Field[];
  submitLabel: string;
  next?: string;
  extra?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  if (state?.info) {
    return <p className="rounded-xl bg-brand-50 p-4 text-brand-900" role="status">{state.info}</p>;
  }
  return (
    <form
      action={formAction}
      // Dikirim sendiri supaya email yang sudah diketik tidak hilang saat kata sandi salah.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="space-y-4"
    >
      {next && <input type="hidden" name="next" value={next} />}
      {fields.map((f) => (
        <label key={f.name} className="block text-sm font-semibold">
          {f.label}
          <Input f={f} />
        </label>
      ))}
      {extra}
      {state?.error && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-600 py-3.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} {submitLabel}
      </button>
    </form>
  );
}

export function AuthLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-brand-700 underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
