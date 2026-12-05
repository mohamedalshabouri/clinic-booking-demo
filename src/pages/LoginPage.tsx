import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type LocationState = {
  from?: string;
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (mounted) {
        setSession(session);
        setCheckingSession(false);
      }
    }

    checkSession();

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSubmitting(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMessage(
        error.message === "Invalid login credentials"
          ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
          : "تعذر تسجيل الدخول. حاول مرة أخرى.",
      );

      setSubmitting(false);
      return;
    }

    navigate(state?.from || "/admin", {
      replace: true,
    });
  };

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
      </main>
    );
  }

  if (session) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-slate-100 p-4"
    >
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl sm:p-9">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-2xl font-bold text-blue-700">
            ش
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            تسجيل دخول الإدارة
          </h1>

          <p className="mt-2 text-slate-500">أدخل بيانات حساب موظف العيادة.</p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block">
            <span className="mb-2 block font-semibold text-slate-700">
              البريد الإلكتروني
            </span>

            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@clinic-demo.com"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-left outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              dir="ltr"
            />
          </label>

          <label className="block">
            <span className="mb-2 block font-semibold text-slate-700">
              كلمة المرور
            </span>

            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              minLength={6}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-left outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              dir="ltr"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-blue-600 px-5 py-4 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            {submitting ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          هذه الصفحة مخصصة لموظفي العيادة فقط.
        </p>
      </section>
    </main>
  );
}
