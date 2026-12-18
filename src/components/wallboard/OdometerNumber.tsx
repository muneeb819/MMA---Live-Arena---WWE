"use client";

import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface OdometerNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  useGrouping?: boolean;
  className?: string;
  digitClassName?: string;
}

const DIGIT_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

function DigitRoller({
  digit,
  slotClassName,
}: {
  digit: string;
  slotClassName?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex h-[1.15em] w-[0.62em] items-center justify-center overflow-hidden align-baseline",
        slotClassName
      )}
      aria-hidden="true"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={digit}
          initial={{ y: "88%", opacity: 0, filter: "blur(2px)" }}
          animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "-88%", opacity: 0, filter: "blur(2px)" }}
          transition={DIGIT_SPRING}
          className="absolute inset-0 flex items-center justify-center will-change-transform"
        >
          {digit}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function OdometerNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  useGrouping = true,
  className,
  digitClassName,
}: OdometerNumberProps) {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping,
  }).format(safe);

  const chars = formatted.split("");
  const totalLen = chars.length;

  return (
    <span
      className={cn("inline-flex items-baseline font-mono tabular-nums leading-none", className)}
      aria-label={`${prefix}${formatted}${suffix}`}
    >
      {prefix && (
        <span className="mr-[0.04em] select-none" aria-hidden="true">
          {prefix}
        </span>
      )}
      {chars.map((char, idx) => {
        // Key from right so adding a leading digit (9 -> 10) keeps right-most slots stable
        const posFromRight = totalLen - idx;
        if (char >= "0" && char <= "9") {
          return (
            <DigitRoller
              key={`d-${posFromRight}`}
              digit={char}
              slotClassName={digitClassName}
            />
          );
        }
        return (
          <span
            key={`p-${posFromRight}-${char}`}
            className="inline-flex h-[1.15em] items-center justify-center px-[0.02em] select-none"
            aria-hidden="true"
          >
            {char}
          </span>
        );
      })}
      {suffix && (
        <span className="ml-[0.04em] select-none" aria-hidden="true">
          {suffix}
        </span>
      )}
    </span>
  );
}
