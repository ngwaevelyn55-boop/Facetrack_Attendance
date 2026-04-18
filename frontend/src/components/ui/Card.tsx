import { clsx } from "clsx";
import type { HTMLAttributes } from "react";

interface Props extends HTMLAttributes<HTMLDivElement> {
  glass?: boolean;
}

export function Card({ className, children, glass, ...props }: Props) {
  return (
    <div
      className={clsx(
        glass
          ? "card-glass p-5"
          : "bg-white rounded-2xl shadow-card border border-gray-100 p-5",
        "animate-fade-in",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
