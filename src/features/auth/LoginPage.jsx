import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/shared/components/common/Button.jsx";
import { useAuth } from "./AuthContext.jsx";

const inputClass =
  "h-10 w-full rounded-[6px] border border-input bg-background px-3 text-sm shadow-sm outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20";

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || "/companies";

  const [form, setForm] = useState({ mobileNumber: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  const onChange = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!form.mobileNumber.trim() || !form.password) {
      setError("Enter your mobile number and password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await login({ mobileNumber: form.mobileNumber.trim(), password: form.password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.message || "Login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form
        onSubmit={onSubmit}
        noValidate
        className="w-full max-w-sm space-y-5 rounded-xl border border-border bg-card p-7 shadow-lift"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <img src="/roadlynk-logo.png" alt="RoadLynk" className="h-12 w-16 object-contain" />
          <p className="eyebrow text-accent">GEO-MATRIX ADMIN PANEL</p>
          <h1 className="font-display text-xl font-semibold tracking-tight">Sign in</h1>
        </div>

        <div>
          <label htmlFor="login-mobile" className="mb-1.5 block text-sm font-medium">
            Mobile number
          </label>
          <input
            id="login-mobile"
            name="mobileNumber"
            type="tel"
            inputMode="numeric"
            autoComplete="username"
            value={form.mobileNumber}
            onChange={onChange}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={onChange}
            className={inputClass}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" loading={submitting} className="w-full">
          Sign in
        </Button>
      </form>
    </div>
  );
}
