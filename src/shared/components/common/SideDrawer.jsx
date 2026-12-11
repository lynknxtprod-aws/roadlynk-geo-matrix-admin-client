import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const ANIMATION_MS = 260;

/**
 * Right-hand slide-over panel. Stays mounted while it slides out, so callers can
 * just flip `open`. Escape and the backdrop call onClose unless `closeDisabled`
 * (for example while saving). The page behind does not scroll while it is open.
 */
export function SideDrawer({ open, onClose, eyebrow, title, footer, closeDisabled = false, children }) {
  const [rendered, setRendered] = useState(open);
  const [shown, setShown] = useState(false);
  const panelRef = useRef(null);

  // Mount, or slide out and then unmount.
  useEffect(() => {
    if (open) {
      setRendered(true);
      return undefined;
    }
    setShown(false);
    const timer = setTimeout(() => setRendered(false), ANIMATION_MS);
    return () => clearTimeout(timer);
  }, [open]);

  // Once mounted off-screen, read its layout so the browser registers the start
  // position, then slide in. Runs before paint, so there is no flash.
  useLayoutEffect(() => {
    if (open && rendered && !shown) {
      panelRef.current?.getBoundingClientRect();
      setShown(true);
    }
  }, [open, rendered, shown]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && !closeDisabled && onClose();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closeDisabled, onClose]);

  if (!rendered) return null;
  const requestClose = () => !closeDisabled && onClose();

  return (
    <div className="fixed inset-0 z-[2000]" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={requestClose}
        className={`fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}
      />
      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div
          ref={panelRef}
          className={`flex w-screen max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${shown ? "translate-x-0" : "translate-x-full"}`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-5">
            <div className="min-w-0">
              {eyebrow && <span className="text-[10px] font-bold uppercase tracking-widest text-red-600">{eyebrow}</span>}
              <h2 className="mt-0.5 truncate text-lg font-extrabold text-slate-900">{title}</h2>
            </div>
            <button
              type="button"
              onClick={requestClose}
              disabled={closeDisabled}
              className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-50"
              aria-label="Close panel"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>

          {footer && (
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">{footer}</div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Footer buttons matching the drawer style. */
export const drawerButton = {
  secondary:
    "rounded-[6px] border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60",
  primary:
    "inline-flex items-center gap-2 rounded-[6px] bg-red-600 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-red-600/20 transition-all hover:bg-red-700 disabled:opacity-70",
};
