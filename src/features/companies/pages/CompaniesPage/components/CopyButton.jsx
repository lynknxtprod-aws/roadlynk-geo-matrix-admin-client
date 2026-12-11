import { Copy } from "lucide-react";
import { useToast } from "@/shared/components/common/Toast.jsx";

export function useCopyToClipboard() {
  const toast = useToast();
  return async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied: ${value}`);
    } catch {
      toast.error("Could not copy to the clipboard.");
    }
  };
}

/** Small copy icon. In the table it appears on row hover (parent needs the `group` class). */
export function CopyButton({ value, label, revealOnHover = true }) {
  const copy = useCopyToClipboard();
  if (!value) return null;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        copy(value, label);
      }}
      title={`Copy ${label.toLowerCase()}`}
      aria-label={`Copy ${label.toLowerCase()}`}
      className={`rounded-lg p-1.5 text-slate-400 transition-all hover:bg-slate-200/70 hover:text-slate-700 focus:opacity-100 ${revealOnHover ? "opacity-0 group-hover:opacity-100" : ""}`}
    >
      <Copy className="size-3.5" />
    </button>
  );
}
