import { LoaderCircle } from "lucide-react";
const variants = {
  primary: "accent-fill shadow-sm hover:brightness-110 disabled:opacity-50",
  dark: "bg-primary text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-50",
  secondary:
    "border border-input bg-background text-foreground shadow-sm hover:bg-secondary disabled:opacity-50",
  ghost:
    "text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50",
};
export function Button({
  variant = "primary",
  loading = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 text-sm font-medium transition-[colors,filter] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:shrink-0 ${variants[variant]} ${className}`}
      {...props}
    >
      {loading && <LoaderCircle className="animate-spin" />}
      {children}
    </button>
  );
}
