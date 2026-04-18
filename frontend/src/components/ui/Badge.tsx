import { clsx } from "clsx";

interface Props {
  label: string;
  color?: "green" | "blue" | "red" | "amber" | "gray" | "cyan" | "violet" | "purple" | "pink";
}

const colors = {
  green:  "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
  blue:   "bg-blue-100    text-blue-700    ring-1 ring-blue-200",
  red:    "bg-red-100     text-red-700     ring-1 ring-red-200",
  amber:  "bg-amber-100   text-amber-700   ring-1 ring-amber-200",
  gray:   "bg-gray-100    text-gray-600    ring-1 ring-gray-200",
  cyan:   "bg-cyan-100    text-cyan-700    ring-1 ring-cyan-200",
  violet: "bg-violet-100  text-violet-700  ring-1 ring-violet-200",
  purple: "bg-purple-100  text-purple-700  ring-1 ring-purple-200",
  pink:   "bg-pink-100    text-pink-700    ring-1 ring-pink-200",
};

export function Badge({ label, color = "gray" }: Props) {
  return (
    <span className={clsx(
      "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide",
      colors[color]
    )}>
      {label}
    </span>
  );
}
