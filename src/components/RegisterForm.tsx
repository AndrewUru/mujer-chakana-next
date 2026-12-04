"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabaseClient";
import { authErrorMessage } from "@/lib/authErrors";
import { Loader2, AlertCircle, MailCheck } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { DURATION, enter } from "@/lib/motion";
import GoogleSignInButton from "./GoogleSignInButton";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordMinLength = 6;
const usernameMinLength = 2;

interface TouchedState {
  email: boolean;
  password: boolean;
  username: boolean;
}

export default function RegisterForm() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [form, setForm] = useState({
    email: "",
    password: "",
    username: "",
  });
  const [touched, setTouched] = useState<TouchedState>({
    email: false,
    password: false,
    username: false,
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [success, setSuccess] = useState(false);
  const tipoPlan = "gratuito";

  const handleGoogleIdToken = async (token: string, nonce: string) => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setFeedback("");
    setSuccess(false);

    try {
      // Supabase crea la cuenta si es nueva; el trigger crea su perfil gratuito.
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token,
        nonce,
      });
      if (error || !data.user) throw error ?? new Error("Missing user");

      const { data: perfiles, error: profileError } = await supabase
        .from("perfiles")
        .select("perfil_completo")
        .eq("user_id", data.user.id);

      if (profileError || !perfiles?.length) {
        setFeedback("Tu sesión con Google está iniciada, pero no pudimos cargar tu perfil. Intenta acceder desde Iniciar sesión.");
        setGoogleLoading(false);
        return;
      }

      router.replace(perfiles[0].perfil_completo ? "/bienvenida" : "/setup");
    } catch {
      setFeedback("No pudimos completar el registro con Google. Inténtalo de nuevo o regístrate con tu correo.");
      setGoogleLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (loading || googleLoading) return;
    setGoogleLoading(true);
    setFeedback("");
    setSuccess(false);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          // Reutiliza el retorno autorizado y la comprobación de perfil del login.
          redirectTo: `${window.location.origin}/auth/login`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      setFeedback("No pudimos abrir Google. Inténtalo de nuevo o regístrate con tu correo.");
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

  const isUsernameInvalid = useMemo(
    () => touched.username && form.username.trim().length < usernameMinLength,
    [form.username, touched.username]
  );

  const handleChange =
    (field: keyof typeof form) =>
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
      username: true,
    });

    if (
      !emailPattern.test(form.email.trim()) ||
      form.password.length < passwordMinLength ||
      form.username.trim().length < usernameMinLength
    ) {
      return;
    }

    setFeedback("");
    setSuccess(false);
    setLoading(true);

    // El perfil lo crea un trigger en la base de datos a partir de estos
    // metadatos (ver supabase/migrations/202611140001_profile_on_signup.sql).
    const {
      data: { user, session },
      error,
    } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: { display_name: form.username.trim() },
        // Sin esto el enlace del correo lleva a la "Site URL" del proyecto.
        emailRedirectTo: `${window.location.origin}/auth/login`,
      },
    });

    if (error) {
      setFeedback(authErrorMessage(error));
      setLoading(false);
      return;
    }

    // Con confirmación de correo no hay sesión todavía: cualquier escritura
    // desde aquí se haría como anónima y RLS la rechazaría.
    if (user && !session) {
      // Supabase devuelve una usuaria sin identidades cuando el correo ya está
      // registrado y confirmado; en ese caso no envía ningún correo.
      if (user.identities?.length === 0) {
        setFeedback("Ya existe una cuenta con este correo. Inicia sesión.");
        setLoading(false);
        return;
      }
      setSuccess(true);
      setFeedback(
        "Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego inicia sesión."
      );
      setLoading(false);
      return;
    }

    if (user) {
      const { data: existing, error: lookupError } = await supabase
        .from("perfiles")
        .select("user_id")
        .eq("user_id", user.id);

      if (!lookupError && existing.length === 0) {
        const { error: insertError } = await supabase.from("perfiles").insert([
          {
            id: user.id,
            user_id: user.id,
            display_name: form.username.trim(),
            perfil_completo: false,
            tipo_plan: tipoPlan,
          },
        ]);

        if (insertError) {
          setFeedback(`Error al crear el perfil: ${insertError.message}`);
          setLoading(false);
          return;
        }
      }

      const today = new Date().toISOString().split("T")[0];
      const arquetipoInicial = "La Visionaria";
      const descripcionInicial =
        "En su cueva interior, La Visionaria recibe imagenes, suenos y revelaciones. Dia para descansar y visionar el ciclo que comienza.";

      const { error: cicloError } = await supabase
        .from("mujer_chakana")
        .insert([
          {
            user_id: user.id,
            dia_ciclo: 1,
            semana: 1,
            fecha: today,
            arquetipo: arquetipoInicial,
            descripcion: descripcionInicial,
          },
        ]);

      if (cicloError) {
        console.error("Error al asignar dia 1 del ciclo:", cicloError.message);
      }

      router.push("/bienvenida");
    }

    setLoading(false);
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={enter(DURATION.slow)}
      className="flex flex-col gap-5 text-left"
      aria-label="Formulario de registro"
    >
      <GoogleSignInButton
        onIdToken={(token, nonce) => void handleGoogleIdToken(token, nonce)}
        disabled={loading || googleLoading}
        fallback={
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={loading || googleLoading}
            data-google-sign-in
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-stone-800 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Image src="/google-icon.svg" alt="" width={20} height={20} />
            )}
            <span>{googleLoading ? "Abriendo Google…" : "Continuar con Google"}</span>
          </button>
        }
      />
      {googleLoading && (
        <p role="status" className="-mt-2 flex items-center justify-center gap-2 text-xs text-rose-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Completando el registro con Google…
        </p>
      )}
      <p className="text-center text-xs leading-relaxed opacity-75">
        Crea tu cuenta con Google sin contraseña. Si ya tienes una cuenta con Google, entrarás directamente.
      </p>
      <div data-auth-divider className="flex items-center gap-3 text-xs text-rose-500">
        <span className="h-px flex-1 bg-current opacity-20" aria-hidden="true" />
        <span>o regístrate con tu correo</span>
        <span className="h-px flex-1 bg-current opacity-20" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <label
          htmlFor="username"
          className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-500"
        >
          Nombre de usuaria
        </label>
        <motion.input
          id="username"
          type="text"
          placeholder="¿Cómo quieres que te llamemos?"
          value={form.username}
          onChange={handleChange("username")}
          onBlur={() => setTouched((prev) => ({ ...prev, username: true }))}
          required
          disabled={loading || googleLoading}
          whileFocus={reduceMotion ? undefined : { scale: 1.01 }}
          className="w-full rounded-xl border border-rose-100 bg-white/70 px-4 py-3 text-sm text-rose-900 shadow-inner placeholder:text-rose-400 focus:border-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-200 transition disabled:opacity-60"
          aria-invalid={isUsernameInvalid}
          aria-describedby={isUsernameInvalid ? "username-error" : undefined}
        />
        {isUsernameInvalid && (
          <motion.p
            id="username-error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-1 text-xs text-rose-500"
          >
            <AlertCircle className="h-4 w-4" />
            Necesitamos al menos {usernameMinLength} caracteres.
          </motion.p>
        )}
      </div>

      <div className="space-y-2">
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
            Ingresa un correo válido.
          </motion.p>
        )}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="password"
          className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-500"
        >
          Contraseña
        </label>
        <motion.input
          id="password"
          type="password"
          placeholder="Crea una contraseña segura"
          value={form.password}
          onChange={handleChange("password")}
          onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
          required
          disabled={loading || googleLoading}
          whileFocus={reduceMotion ? undefined : { scale: 1.01 }}
          className="w-full rounded-xl border border-rose-100 bg-white/70 px-4 py-3 text-sm text-rose-900 shadow-inner placeholder:text-rose-400 focus:border-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-200 transition disabled:opacity-60"
          autoComplete="new-password"
          aria-invalid={isPasswordInvalid}
          aria-describedby={isPasswordInvalid ? "password-error" : undefined}
        />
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
      </div>

      <div data-account-note className="rounded-3xl border border-amber-200/60 bg-amber-50/70 px-5 py-4 text-xs text-amber-700">
        <strong>Importante:</strong> al registrarte con correo configuraremos tu ciclo en
        el día 1. Podrás ajustarlo desde el dashboard cuando lo necesites.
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
            Creando cuenta...
          </>
        ) : (
          "Registrarme gratis"
        )}
      </motion.button>

      <p className="text-center text-xs leading-relaxed opacity-75">
        Al registrarte aceptas las{" "}
        <Link href="/condiciones" className="underline underline-offset-2">condiciones del servicio</Link>{" "}
        y la <Link href="/privacidad" className="underline underline-offset-2">política de privacidad</Link>.
      </p>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={enter()}
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm shadow ${
              success
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
            role={success ? "status" : "alert"}
            aria-live={success ? "polite" : "assertive"}
          >
            {success ? (
              <MailCheck className="h-5 w-5 shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0" />
            )}
            <span>{feedback}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.form>
  );
}
