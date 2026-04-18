import { useNavigate } from "react-router-dom";

interface Props {
  to?: string;
  label?: string;
}

export function BackButton({ to, label = "Back" }: Props) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => (to ? navigate(to) : navigate(-1))}
      className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-indigo-600 font-medium transition-colors mb-2"
    >
      ← {label}
    </button>
  );
}
