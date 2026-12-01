"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { authErrorMessage, isEmailNotConfirmed } from "@/lib/authErrors";
import { Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { DURATION, enter } from "@/lib/motion";
import Link from "next/link";
import GoogleSignInButton from "./GoogleSignInButton";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordMinLength = 6;

interface TouchedState {
  email: boolean;
  password: boolean;
}

export default function LoginForm() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const passwordRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({ email: "", password: "" });
  const [touched, setTouched] = useState<TouchedState>({
    email: false,
    password: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    // Al volver del correo de confirmación con un enlace caducado o ya usado,
    // Supabase lo indica en el fragmento de la URL.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("error")) {
      setFeedback(
        hash.get("error_code") === "otp_expired"
          ? "Ese enlace ha caducado o ya se usó. Si ya confirmaste tu correo, inicia sesión; si no, escribe tus datos y te enviaremos uno nuevo."
          : hash.get("error") === "access_denied"
            ? "No se completó el acceso con Google. Puedes intentarlo de nuevo o entrar con tu correo."
            : "No pudimos completar el acceso. Inténtalo de nuevo o entra con tu correo."
      );
      window.history.replaceState(null, "", window.location.pathname);
      return;
    }

    async function checkSession() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data: perfiles, error } = await supabase
        .from("perfiles")
        .select("perfil_completo")
        .eq("user_id", user.id);

      if (perfiles && perfiles.length > 0) {
        const perfil = perfiles[0];
        router.replace(perfil.perfil_completo ? "/bienvenida" : "/setup");
      } else {
        setFeedback(error
          ? "No pudimos cargar tu perfil. Recarga la página para intentarlo de nuevo."
          : "Tu cuenta todavía no tiene un perfil. Contacta con asistencia para completar el acceso.");
      }
    }

    checkSession().catch(() => setFeedback("No pudimos comprobar tu sesión. Comprueba tu conexión e inténtalo de nuevo."));
  }, [router]);

  /** Lleva a la bienvenida o a configurar el perfil. Devuelve false si no pudo. */
  const routeAfterSignIn = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data: perfiles, error } = await supabase
      .from("perfiles")
      .select("perfil_completo")
      .eq("user_id", user.id);

    if (error || !perfiles || perfiles.length === 0) {
      setFeedback("No encontramos un perfil asociado a este usuario.");
      return false;
    }

    router.push(perfiles[0].perfil_completo ? "/bienvenida" : "/setup");
    return true;
  };

  // Acceso principal con Google: el token llega aquí sin salir de la web.
  const handleGoogleIdToken = async (token: string, nonce: string) => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setFeedback("");
    setCanResend(false);

    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce });
    if (error) {
      setFeedback("No pudimos completar el acceso con Google. Inténtalo de nuevo o entra con tu correo.");
      setGoogleLoading(false);
      return;
    }
    if (!(await routeAfterSignIn())) setGoogleLoading(false);
  };

  // Alternativa por redirección, si Google Identity Services no llega a cargar.
  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setFeedback("");
    setCanResend(false);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/login`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
      // Se mantiene el estado de carga hasta salir hacia Google.
    } catch {
      setFeedback("No pudimos abrir el acceso con Google. Inténtalo de nuevo o entra con tu correo.");
      setGoogleLoading(false);
    }
  };

  const isEmailInvalid = useMemo(
    () => touched.email && !emailPattern.test(form.email.trim()),
    [form.email, touched.email]
  );

  const isPasswordInvalid = useMemo(
    () => touched.password && form.password.length < passwordMinLength,
    [form.password, touched.password]
  );

  const handleChange =
    (field: "email" | "password") =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setForm((prev) => ({ ...prev, [field]: value }));
    };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || googleLoading) return;

    setTouched({
      email: true,
      password: true,
    });

    if (
      !emailPattern.test(form.email.trim()) ||
      form.password.length < passwordMinLength
    ) {
      return;
    }

    setFeedback("");
    setCanResend(false);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: form.email.trim(),
      password: form.password,
    });

    if (error) {
      setFeedback(authErrorMessage(error));
      setCanResend(isEmailNotConfirmed(error));
      setLoading(false);
      passwordRef.current?.focus();
      return;
    }

    await routeAfterSignIn();
    setLoading(false);
  };

  const resendConfirmation = async () => {
    if (resending) return;
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: form.email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/login` },
    });
    setFeedback(
      error
        ? authErrorMessage(error)
        : "Te enviamos un nuevo correo de confirmación. Revisa también la carpeta de spam."
    );
    if (!error) setCanResend(false);
    setResending(false);
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={enter(DURATION.slow)}
      className="flex flex-col gap-5"
      aria-label="Formulario de inicio de sesión"
    >
      <GoogleSignInButton
        onIdToken={(token, nonce) => void handleGoogleIdToken(token, nonce)}
        disabled={loading || googleLoading}
        fallback={
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || googleLoading}
            data-google-sign-in
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-stone-800 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {googleLoading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : (
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.87 46.98 24.55Z" />
                <path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.78-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
              </svg>
            )}
            <span aria-live="polite">{googleLoading ? "Abriendo Google…" : "Continuar con Google"}</span>
          </button>
        }
      />
      {googleLoading && (
        <p role="status" className="-mt-2 flex items-center justify-center gap-2 text-xs text-rose-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Entrando con Google…
        </p>
      )}
      <div data-auth-divider className="flex items-center gap-3 text-xs text-rose-500">
        <span className="h-px flex-1 bg-current opacity-20" aria-hidden="true" />
        <span>o con tu correo</span>
        <span className="h-px flex-1 bg-current opacity-20" aria-hidden="true" />
      </div>
      <div className="space-y-2 text-left">
        <label
          htmlFor="email"
          className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-500"
        >
          Correo electrónico
        </label>
        <div className="relative">
          <motion.input
            id="email"
            type="email"
            placeholder="tu@email.com"
            value={form.email}
            onChange={handleChange("email")}
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            required
            disabled={loading || googleLoading}
            whileFocus={reduceMotion ? undefined : { scale: 1.01 }}
            className="w-full rounded-xl border border-rose-100 bg-white/70 px-4 py-3 text-sm text-rose-900 shadow-inner placeholder:text-rose-400 focus:border-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-200 transition disabled:opacity-60"
            autoComplete="email"
            aria-invalid={isEmailInvalid}
            aria-describedby={isEmailInvalid ? "email-error" : undefined}
          />
          {loading && (
            <Loader2 className="absolute right-3 top-3 h-5 w-5 animate-spin text-rose-400" />
          )}
        </div>
        {isEmailInvalid && (
          <motion.p
            id="email-error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-1 text-xs text-rose-500"
          >
            <AlertCircle className="h-4 w-4" />
            Ingresa un correo valido.
          </motion.p>
        )}
      </div>

      <div className="space-y-2 text-left">
        <label
          htmlFor="password"
          className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-500"
        >
          Contraseña
        </label>
        <div className="relative">
          <motion.input
            id="password"
            ref={passwordRef}
            type={showPassword ? "text" : "password"}
            placeholder="Tu contraseña"
            value={form.password}
            onChange={handleChange("password")}
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            required
            disabled={loading || googleLoading}
            whileFocus={reduceMotion ? undefined : { scale: 1.01 }}
            className="w-full rounded-xl border border-rose-100 bg-white/70 px-4 py-3 text-sm text-rose-900 shadow-inner placeholder:text-rose-400 focus:border-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-200 transition disabled:opacity-60"
            autoComplete="current-password"
            aria-invalid={isPasswordInvalid}
            aria-describedby={isPasswordInvalid ? "password-error" : undefined}
          />
          <button
            type="button"
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-rose-400 transition hover:bg-rose-50 hover:text-rose-600"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        {isPasswordInvalid && (
          <motion.p
            id="password-error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-1 text-xs text-rose-500"
          >
            <AlertCircle className="h-4 w-4" />
            Mínimo {passwordMinLength} caracteres.
          </motion.p>
        )}
        <div className="flex justify-end text-xs">
          <Link
            href="/auth/recuperar"
            className="inline-flex min-h-11 items-center text-rose-500 underline-offset-2 transition hover:text-rose-700 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
      </div>

      <motion.button
        type="submit"
        disabled={loading || googleLoading}
        whileHover={reduceMotion ? undefined : { scale: loading ? 1 : 1.02 }}
        whileTap={reduceMotion ? undefined : { scale: loading ? 1 : 0.96 }}
        className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-rose-600 via-rose-700 to-rose-800 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Iniciando sesión...
          </>
        ) : (
          "Iniciar sesión"
        )}
      </motion.button>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={enter()}
            className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 shadow"
            role="alert"
            aria-live="assertive"
          >
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>
              {feedback}
              {canResend && (
                <button
                  type="button"
                  onClick={resendConfirmation}
                  disabled={resending}
                  className="mt-2 block min-h-11 font-semibold underline underline-offset-2 disabled:opacity-60"
                >
                  {resending ? "Enviando…" : "Reenviar correo de confirmación"}
                </button>
              )}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col items-center gap-2 text-xs text-rose-500">
        <span>¿No tienes cuenta todavía?</span>
        <button
          type="button"
          onClick={() => router.push("/auth/register")}
          className="min-h-11 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100"
        >
          Regístrate gratis aquí
        </button>
      </div>
    </motion.form>
  );
}
