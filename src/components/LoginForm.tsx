"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { returnPath } from "@/lib/accessRoutes";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { authErrorMessage, isEmailNotConfirmed } from "@/lib/authErrors";
import { Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { DURATION, enter } from "@/lib/motion";
import Link from "next/link";
import GoogleSignInButton, { GoogleRedirectButton } from "./GoogleSignInButton";
import { destinationProblem, profileDestination, signInWithGoogleToken, startGoogleRedirect } from "@/lib/authFlow";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordMinLength = 6;

interface TouchedState {
  email: boolean;
  password: boolean;
}

function loginDestination() {
  return returnPath(new URLSearchParams(window.location.search).get("next"));
}

function afterLogin(path: "/bienvenida" | "/setup") {
  // La configuración de un perfil nuevo tiene prioridad sobre el enlace de entrada.
  if (path === "/setup") return path;
  return loginDestination() ?? path;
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
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      return;
    }

    // Al volver de Google por redirección (o con una sesión abierta) se decide el destino.
    let active = true;
    profileDestination(supabase)
      .then((destination) => {
        if (!active) return;
        if (destination.ok) router.replace(afterLogin(destination.path));
        else if (destination.reason !== "sin-sesion") setFeedback(destinationProblem(destination.reason));
      })
      .catch(() => setFeedback("No pudimos comprobar tu sesión. Comprueba tu conexión e inténtalo de nuevo."));
    return () => { active = false; };
  }, [router]);

  /** Lleva a la bienvenida o a configurar el perfil. Devuelve false si no pudo. */
  const routeAfterSignIn = async () => {
    const destination = await profileDestination(supabase);
    if (!destination.ok) {
      setFeedback(destinationProblem(destination.reason));
      return false;
    }
    router.replace(afterLogin(destination.path));
    return true;
  };

  // Acceso principal con Google: el token llega aquí sin salir de la web.
  const handleGoogleIdToken = async (token: string, nonce: string) => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setFeedback("");
    setCanResend(false);

    try {
      const destination = await signInWithGoogleToken(supabase, token, nonce);
      if (destination.ok) { router.replace(afterLogin(destination.path)); return; }
      setFeedback(destination.reason === "google"
        ? "No pudimos completar el acceso con Google. Inténtalo de nuevo o entra con tu correo."
        : destinationProblem(destination.reason));
    } catch {
      setFeedback("No pudimos conectar con el servicio de acceso. Comprueba tu conexión e inténtalo de nuevo.");
    }
    setGoogleLoading(false);
  };

  // Alternativa por redirección, si Google Identity Services no llega a cargar.
  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setFeedback("");
    setCanResend(false);
    // Si sale bien, se mantiene el estado de carga hasta salir hacia Google.
    const started = await startGoogleRedirect(supabase, window.location.origin, loginDestination()).catch(() => false);
    if (!started) {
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

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      });

      if (error) {
        setFeedback(authErrorMessage(error));
        setCanResend(isEmailNotConfirmed(error));
        passwordRef.current?.focus();
        return;
      }

      // Con éxito, el botón sigue en espera hasta que llega la nueva página.
      if (await routeAfterSignIn()) return;
    } catch {
      setFeedback("No pudimos conectar con el servicio de acceso. Comprueba tu conexión e inténtalo de nuevo.");
    }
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
        fallback={<GoogleRedirectButton onClick={() => void handleGoogleSignIn()} disabled={loading || googleLoading} loading={googleLoading} />}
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
