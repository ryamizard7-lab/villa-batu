"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

/** Tombol kirim form server action: berputar dan terkunci selama diproses, supaya tidak terkesan diam. */
export function SubmitButton({
  className,
  children,
  disabled,
  confirmMessage,
  pendingText = "Memproses…",
}: {
  className?: string;
  children: React.ReactNode;
  disabled?: boolean;
  confirmMessage?: string;
  pendingText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={disabled || pending}
      aria-busy={pending}
      onClick={(e) => {
        if (confirmMessage && e.currentTarget.form?.checkValidity() !== false && !confirm(confirmMessage)) e.preventDefault();
      }}
    >
      {pending ? (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {pendingText}
        </span>
      ) : (
        children
      )}
    </button>
  );
}
