"use client";

import { useState } from "react";
import { cn } from "@/lib/format";

const digits = (v: string) => v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
const dotted = (v: string) => (v ? Number(v).toLocaleString("id-ID") : "");

/**
 * Isian rupiah dengan titik ribuan otomatis (1.500.000). Yang dikirim ke server tetap angka polos.
 * Pakai `name` + `defaultValue` di form biasa, atau `value` + `onChange` bila dikendalikan dari luar.
 */
export function PriceInput({
  name,
  defaultValue = "",
  value,
  onChange,
  className,
  ...rest
}: {
  name?: string;
  defaultValue?: string | number | null;
  value?: string;
  onChange?: (digits: string) => void;
} & Omit<React.ComponentProps<"input">, "name" | "defaultValue" | "value" | "onChange" | "type">) {
  const [own, setOwn] = useState(digits(String(defaultValue ?? "")));
  const raw = value === undefined ? own : digits(value);
  return (
    <>
      {name && <input type="hidden" name={name} value={raw} />}
      <span className={cn("flex items-center gap-1 focus-within:border-brand-600", className)}>
        <span className="text-muted" aria-hidden>Rp</span>
        <input
          {...rest}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={dotted(raw)}
          onChange={(e) => {
            const d = digits(e.target.value);
            setOwn(d);
            onChange?.(d);
          }}
          className="w-full min-w-0 bg-transparent font-normal outline-none"
        />
      </span>
    </>
  );
}
