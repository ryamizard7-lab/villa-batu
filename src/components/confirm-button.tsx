"use client";

/** Tombol kirim form yang bertanya dulu sebelum aksi besar. */
export function ConfirmButton({ message, className, children }: { message: string; className?: string; children: React.ReactNode }) {
  return <button className={className} onClick={(e) => e.currentTarget.form?.checkValidity() !== false && !confirm(message) && e.preventDefault()}>{children}</button>;
}
