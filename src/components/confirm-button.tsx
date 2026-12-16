"use client";

import { SubmitButton } from "./submit-button";

/** Tombol kirim form yang bertanya dulu sebelum aksi besar. */
export function ConfirmButton({ message, className, children }: { message: string; className?: string; children: React.ReactNode }) {
  return <SubmitButton className={className} confirmMessage={message}>{children}</SubmitButton>;
}
