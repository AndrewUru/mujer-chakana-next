"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, RefreshCcw } from "lucide-react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import {
  defaultPreferences, deviceTimeZone, getJourneyStart, LIFE_PATHS, REALMS, localDate, previewCycleStart, previewJourneyStart,
  type ExperiencePreferences, type CycleMode, type LifePath, type Realm,
} from "@/lib/experience";
import { loadExperience } from "@/lib/experience-store";
import styles from "./SetupPerfil.module.css";
import AvatarUploader from "./AvatarUploader";
import { defaultAvatar, ELEMENT_AVATARS } from "@/lib/avatars";

// El formulario se recorre por pasos para que no se convierta en una columna interminable.
const STEPS = [
  { id: "identidad", label: "Identidad" },
  { id: "ciclo", label: "Tu ciclo" },
  { id: "camino", label: "Mi Camino" },
] as const;
type StepIndex = 0 | 1 | 2;

const MODES: { value: CycleMode; title: string; detail: string }[] = [
  { value: "lunar", title: "Solo Luna exterior", detail: "Te guía la fase de la Luna de cada día. No guardamos datos de tu cuerpo." },
  { value: "menstrual", title: "Ciclo menstrual", detail: "Contamos los días desde el inicio que indiques. La Luna no cambia ese conteo." },
  { value: "ambos", title: "Ambos ciclos", detail: "Tu conteo corporal y la Luna exterior, uno junto al otro, sin mezclarse." },
];

const PHASE_NAMES = ["Menstruación", "Folicular posmenstrual", "Momento ovulatorio", "Lútea"];

type Field = "fecha" | "fecha-recorrido" | "consentimiento" | "duracion";
const FIELD_IDS: Record<Field, string> = { fecha: "cycle-start", "fecha-recorrido": "journey-start", consentimiento: "body-consent", duracion: "cycle-length" };
type Notice = { text: string; field?: Field; retry?: boolean };
type Snapshot = { username: string; avatarUrl: string; preferences: ExperiencePreferences };
type LoadState = "loading" | "ready" | "error";
type SaveState = "idle" | "saving" | "saved" | "error";

const snapshotKey = (value: Snapshot) => JSON.stringify(value);

/** Traduce los avisos del servidor (guardar_experiencia) a la acción que corresponde. */
function serverProblem(message: string): { notice: Notice; step?: StepIndex } {
  if (/futura/i.test(message)) return { notice: { text: "Elige hoy o un día anterior.", field: "fecha" }, step: 1 };
  if (/seguimiento corporal/i.test(message)) return { notice: { text: "Confirma que deseas guardar voluntariamente la información de tu ciclo.", field: "consentimiento" }, step: 1 };
  if (/perfil no encontrado/i.test(message)) return { notice: { text: "No encontramos tu perfil. Recarga la página o vuelve a iniciar sesión.", retry: true } };
  return { notice: { text: "No pudimos guardar tus cambios. Siguen aquí: comprueba la conexión y vuelve a intentarlo.", retry: true } };
}

export default function SetupPerfil() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [userId, setUserId] = useState("");
  const [preferences, setPreferences] = useState<ExperiencePreferences>(defaultPreferences());
  const [available, setAvailable] = useState(true);
  const patch = (value: Partial<ExperiencePreferences>) => setPreferences(current => ({ ...current, ...value }));
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadProblem, setLoadProblem] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const savingRef = useRef(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // input[type=date] devuelve "" con una fecha incompleta o imposible: se distingue de un campo vacío.
  const [badDate, setBadDate] = useState<{ cycle: boolean; journey: boolean }>({ cycle: false, journey: false });
  const [step, setStep] = useState<StepIndex>(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const router = useRouter();

  const load = useCallback(async () => {
    setLoadState("loading");
    setLoadProblem("");
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      // Un fallo de red no es una sesión cerrada: no se expulsa a la persona.
      if (error && isAuthRetryableFetchError(error)) throw error;
      if (!user) { router.replace("/auth/login"); return; }

      const { data: perfil, error: profileError } = await supabase.from("perfiles").select("*").eq("user_id", user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!perfil) {
        // Sin perfil no se puede guardar: mostrar un formulario vacío invitaría a sobrescribir nada.
        setLoadProblem("Tu cuenta todavía no tiene un perfil preparado. Vuelve a intentarlo en unos segundos.");
        setLoadState("error");
        return;
      }
      const result = await loadExperience(supabase, user.id, perfil.fecha_inicio || null);
      const loaded: Snapshot = {
        username: perfil.display_name || "",
        avatarUrl: perfil.avatar_url || "",
        preferences: { ...result.preferences, zona_horaria: deviceTimeZone(result.preferences.zona_horaria) },
      };
      setUserId(user.id);
      setEmail(perfil.email || user.email || "");
      setUsername(loaded.username);
      setAvatarUrl(loaded.avatarUrl);
      setPreferences(loaded.preferences);
      setAvailable(result.available);
      setSaved(snapshotKey(loaded));
      setLoadState("ready");
    } catch {
      setLoadProblem("No pudimos cargar tu perfil. Tus datos guardados no han cambiado.");
      setLoadState("error");
    }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  const current: Snapshot = { username, avatarUrl, preferences };
  const dirty = saved !== null && snapshotKey(current) !== saved;

  // Avisa antes de salir de la página con cambios sin guardar.
  useEffect(() => {
    if (!dirty || saveState === "saved") return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saveState]);

  // Los avisos se muestran en el propio formulario, nunca con alert()/confirm().
  // Si el error pertenece a otro paso, se abre ese paso y se enfoca el campo.
  const fail = (next: Notice, at?: StepIndex) => {
    setNotice(next);
    setSaveState("error");
    if (at !== undefined) setStep(at);
    if (next.field) {
      const id = FIELD_IDS[next.field];
      requestAnimationFrame(() => document.getElementById(id)?.focus());
    }
  };

  const today = localDate(new Date(), preferences.zona_horaria);
  const bodyTracking = preferences.modalidad !== "lunar";

  const handleSave = async () => {
    if (savingRef.current) return;
    setNotice(null);

    if (!available) { fail({ text: "La configuración ampliada todavía no está disponible. Inténtalo después de la actualización." }); return; }
    if (username.trim().length > 100) { fail({ text: "Tu nombre puede tener hasta 100 caracteres." }, 0); return; }
    if (bodyTracking && badDate.cycle) { fail({ text: "La fecha de inicio no es válida. Corrígela o déjala vacía.", field: "fecha" }, 1); return; }
    if (bodyTracking && preferences.inicio_menstrual && preferences.inicio_menstrual > today) { fail({ text: "Elige hoy o un día anterior.", field: "fecha" }, 1); return; }
    if (bodyTracking && preferences.duracion_ciclo !== null && (!Number.isInteger(preferences.duracion_ciclo) || preferences.duracion_ciclo < 15 || preferences.duracion_ciclo > 120)) { fail({ text: "Introduce una duración entre 15 y 120 días, o deja el campo vacío.", field: "duracion" }, 1); return; }
    if (bodyTracking && !preferences.consentimiento_corporal) { fail({ text: "Confirma que deseas guardar voluntariamente la información de tu ciclo.", field: "consentimiento" }, 1); return; }
    const journeyStart = getJourneyStart(preferences);
    if (badDate.journey && !(bodyTracking && preferences.inicio_menstrual)) { fail({ text: "La fecha del recorrido no es válida. Corrígela o déjala vacía.", field: "fecha-recorrido" }, 2); return; }
    if (journeyStart && journeyStart > today) { fail({ text: "Elige hoy o un día anterior.", field: "fecha-recorrido" }, 2); return; }

    savingRef.current = true;
    setSaveState("saving");
    const sent: Snapshot = { username, avatarUrl, preferences: { ...preferences, recorrido_inicio: journeyStart || today } };
    try {
      const { error } = await supabase.rpc("guardar_experiencia", {
        p_nombre: sent.username, p_avatar: sent.avatarUrl, p_preferencias: sent.preferences,
      });
      if (error) {
        const problem = serverProblem(error.message ?? "");
        savingRef.current = false;
        fail(problem.notice, problem.step);
        return;
      }
    } catch {
      savingRef.current = false;
      fail({ text: "No pudimos conectar. Tus cambios siguen aquí y aún no se han guardado.", retry: true });
      return;
    }
    // Solo tras la confirmación del servidor: se marca como guardado y se entra al espacio.
    // El botón queda bloqueado hasta que carga el dashboard.
    setPreferences(sent.preferences);
    setSaved(snapshotKey(sent));
    setSaveState("saved");
    setNotice({ text: "Perfil y ciclo guardados. Entrando en tu espacio…" });
    router.push("/dashboard");
  };

  // Pestañas accesibles: flechas, Inicio y Fin mueven el foco entre pasos.
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    let next: number | null = null;
    if (event.key in keys) next = (step + keys[event.key] + STEPS.length) % STEPS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = STEPS.length - 1;
    if (next === null) return;
    event.preventDefault();
    setStep(next as StepIndex);
    tabRefs.current[next]?.focus();
  };

  if (loadState === "loading")
    return (
      <p className={styles.loading} role="status">
        Cargando tu perfil sagrado...
      </p>
    );

  if (loadState === "error")
    return (
      <div className={styles.loadError} role="alert">
        <p>{loadProblem}</p>
        <button type="button" className={styles.next} onClick={() => void load()}>
          <RefreshCcw size={16} aria-hidden="true" /> Volver a intentarlo
        </button>
      </div>
    );

  const mode = MODES.find(option => option.value === preferences.modalidad) ?? MODES[0];
  const path = LIFE_PATHS.find(option => option.id === preferences.camino);
  const summaries = [username.trim() || "Sin nombre", mode.title, path?.name ?? "Sin etapa elegida"];
  const saving = saveState === "saving" || saveState === "saved";
  const cyclePreview = badDate.cycle
    ? { status: "invalid" as const, message: "Esa fecha no es válida. Usa el formato día, mes y año." }
    : previewCycleStart(preferences, preferences.inicio_menstrual);
  const journeyLinked = bodyTracking && Boolean(preferences.inicio_menstrual);
  const journeyPreview = badDate.journey && !journeyLinked
    ? { status: "invalid" as const, message: "Esa fecha no es válida. Usa el formato día, mes y año." }
    : previewJourneyStart(getJourneyStart(preferences), preferences.zona_horaria);
  const fieldError = (field: Field) => notice?.field === field;
  const describe = (field: Field, ...ids: string[]) => [...ids, fieldError(field) ? "setup-notice" : ""].filter(Boolean).join(" ") || undefined;
  const status = saveState === "saving" ? "Guardando tus cambios…"
    : saveState === "saved" ? "Cambios guardados."
    : saveState === "error" ? "Tus cambios no se han guardado todavía."
    : dirty ? "Tienes cambios sin guardar." : "No hay cambios pendientes.";

  return (
    <div className={styles.form} data-field-surface="dark">
      <div role="tablist" aria-label="Secciones de tu perfil" className={styles.steps} onKeyDown={onTabKey}>
        {STEPS.map((item, index) => (
          <button
            key={item.id}
            ref={element => { tabRefs.current[index] = element; }}
            id={`setup-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={step === index}
            aria-controls={`setup-panel-${item.id}`}
            tabIndex={step === index ? 0 : -1}
            onClick={() => setStep(index as StepIndex)}
          >
            <span className={styles.stepNumber}>0{index + 1}</span>
            <span className={styles.stepText}>
              <strong>{item.label}</strong>
              <small>{summaries[index]}</small>
            </span>
          </button>
        ))}
      </div>

      <section role="tabpanel" id="setup-panel-identidad" aria-labelledby="setup-tab-identidad" hidden={step !== 0} className={styles.stepPanel}>
        <div className={styles.identityRow}>
          <Image src={avatarUrl || defaultAvatar(email)} alt="Tu imagen actual" width={80} height={80} className={styles.avatar} />
          <div className={styles.grow}>
            <label htmlFor="profile-name">Tu nombre o seudónimo</label>
            <input
              id="profile-name"
              autoComplete="nickname"
              maxLength={100}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={styles.input}
            />
          </div>
        </div>

        <p className={styles.label}>Tu imagen <span>(opcional)</span></p>
        <AvatarUploader
          userId={userId}
          onUpload={(url) => setAvatarUrl(url)}
          setIsUploading={setIsUploading}
        />

        <div role="group" aria-labelledby="element-avatars-label" className={styles.elements}>
          <p id="element-avatars-label">O elige un elemento</p>
          <div>
            {ELEMENT_AVATARS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={avatarUrl === option.src}
                aria-label={`Usar el avatar de ${option.label}`}
                onClick={() => setAvatarUrl(option.src)}
              >
                <Image src={option.src} alt="" width={56} height={56} />
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section role="tabpanel" id="setup-panel-ciclo" aria-labelledby="setup-tab-ciclo" hidden={step !== 1} className={styles.stepPanel}>
        <fieldset className={styles.modes}>
          <legend>Honra tu naturaleza cíclica</legend>
          <p className={styles.help}>Elige cómo quieres acompañarte. No necesitas menstruar para usar este espacio.</p>
          <div className={styles.modeGrid}>
            {MODES.map(option => (
              <label key={option.value} className={styles.mode}>
                <input
                  type="radio"
                  name="cycle-mode"
                  value={option.value}
                  checked={preferences.modalidad === option.value}
                  onChange={() => patch({ modalidad: option.value })}
                />
                <strong>{option.title}</strong>
                <small>{option.detail}</small>
              </label>
            ))}
          </div>
        </fieldset>

        <dl className={styles.glossary} aria-label="Tres ritmos distintos">
          {bodyTracking && <div><dt>Conteo corporal</dt><dd>Días desde el inicio que indiques. Sigue sumando (29, 30…) hasta que registres un nuevo inicio: el calendario no lo decide por ti.</dd></div>}
          <div><dt>Recorrido de 28 Lunas</dt><dd>Un camino simbólico de 28 presencias. Al terminar empieza otra vuelta; no es la duración de tu ciclo.</dd></div>
          <div><dt>Luna exterior</dt><dd>La fase astronómica de hoy, igual para todas.{preferences.modalidad === "lunar" ? " En este modo, la Luna elige la presencia de cada día." : ""}</dd></div>
        </dl>

        {bodyTracking && (
          <div className={styles.bodyFields}>
            <div className={styles.grid2}>
              <div>
                <label htmlFor="cycle-start">Primer día de tu último ciclo <span>(opcional)</span></label>
                <input
                  id="cycle-start" type="date" max={today} value={preferences.inicio_menstrual || ""} className={styles.input}
                  onChange={e => { patch({ inicio_menstrual: e.target.value || null }); setBadDate(value => ({ ...value, cycle: e.target.validity.badInput })); }}
                  aria-invalid={fieldError("fecha") || cyclePreview.status === "invalid" || cyclePreview.status === "future"}
                  aria-describedby={describe("fecha", "cycle-start-preview")}
                />
              </div>
              <div>
                <label htmlFor="cycle-length">Duración habitual en días <span>(opcional)</span></label>
                <input id="cycle-length" type="number" inputMode="numeric" min="15" max="120" value={preferences.duracion_ciclo ?? ""} onChange={e => patch({ duracion_ciclo: e.target.value ? Number(e.target.value) : null })} className={styles.input} aria-invalid={fieldError("duracion")} aria-describedby={describe("duracion", "cycle-length-help")} />
              </div>
            </div>
            <p id="cycle-start-preview" className={styles.preview} data-status={cyclePreview.status} role="status" aria-live="polite">{cyclePreview.message}</p>
            <p id="cycle-length-help" className={styles.help}>Puedes corregir la fecha cuando quieras: guardar o recargar el perfil no vuelve a empezar en el día 1. La duración es solo una referencia; no estimamos fases a partir de ella.</p>
            <label className={styles.check}><input type="checkbox" checked={preferences.ciclo_irregular} onChange={e => patch({ ciclo_irregular: e.target.checked })} />Mi ciclo es irregular o prefiero no estimarlo</label>
            <label htmlFor="declared-phase">Tu momento de hoy <span>(opcional)</span></label>
            <select id="declared-phase" className={styles.input} aria-describedby="declared-phase-help" value={preferences.fase_declarada_fecha === today ? preferences.fase_declarada || "" : ""} onChange={e => patch({ fase_declarada: (e.target.value || null) as Realm | null, fase_declarada_fecha: e.target.value ? today : null })}>
              <option value="">Fase no determinada</option>{REALMS.map((realm, index) => <option key={realm} value={realm}>{realm} · {PHASE_NAMES[index]}</option>)}
            </select>
            <p id="declared-phase-help" className={styles.help}>Solo lo que tú observas hoy. No deducimos la ovulación ni ninguna fase a partir de una fecha. Las correspondencias con los reinos son simbólicas.</p>
            <label className={`${styles.check} ${styles.consent}`}><input id="body-consent" type="checkbox" checked={preferences.consentimiento_corporal} onChange={e => patch({ consentimiento_corporal: e.target.checked })} aria-invalid={fieldError("consentimiento")} aria-describedby={describe("consentimiento")} />Deseo guardar voluntariamente estos datos privados para mi seguimiento. Puedo desactivarlo y borrarlos eligiendo solo Luna exterior.</label>
          </div>
        )}
      </section>

      <section role="tabpanel" id="setup-panel-camino" aria-labelledby="setup-tab-camino" hidden={step !== 2} className={styles.stepPanel}>
        <label htmlFor="life-path">La etapa con la que te identificas <span>(opcional)</span></label>
        <select id="life-path" className={styles.input} value={preferences.camino || ""} onChange={e => patch({ camino: (e.target.value || null) as LifePath | null })}>
          <option value="">Sin selección</option>{LIFE_PATHS.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
        <p className={styles.help}>{path ? `${path.description}. ` : ""}Puedes cambiar o eliminar tu selección. No depende de tu edad ni exige maternidad biológica.</p>
        <label htmlFor="intention">Mi intención <span>(opcional)</span></label>
        <textarea id="intention" className={styles.input} maxLength={500} rows={3} value={preferences.intencion} onChange={e => patch({ intencion: e.target.value })} />
        <label htmlFor="journey-start">Inicio del recorrido de 28 Lunas</label>
        <input
          id="journey-start" type="date" max={today} className={styles.input} value={getJourneyStart(preferences) || ""} readOnly={journeyLinked}
          onChange={e => { patch({ recorrido_inicio: e.target.value || null }); setBadDate(value => ({ ...value, journey: e.target.validity.badInput })); }}
          aria-describedby={describe("fecha-recorrido", "journey-start-help", "journey-start-preview")}
          aria-invalid={fieldError("fecha-recorrido") || (!journeyLinked && (journeyPreview.status === "invalid" || journeyPreview.status === "future"))}
        />
        <p id="journey-start-help" className={styles.help}>{journeyLinked ? "Usamos el inicio que indicaste en Tu ciclo. Para corregirlo, cambia esa fecha; guardar el perfil no vuelve a empezar en el día 1." : "Elige cuándo comienza tu recorrido simbólico de 28 Lunas."}</p>
        <p id="journey-start-preview" className={styles.preview} data-status={journeyPreview.status} role="status" aria-live="polite">{journeyPreview.message}</p>
      </section>

      <div className={styles.footer}>
        {!available && <p className={styles.notice} role="alert">La configuración ampliada necesita completar la actualización del servicio. Tu experiencia actual sigue disponible.</p>}
        {notice && (
          <div id="setup-notice" role={saveState === "saved" ? "status" : "alert"} className={`${styles.notice} ${saveState === "saved" ? styles.ok : ""}`}>
            <p>{notice.text}</p>
            {notice.retry && saveState === "error" && (
              <button type="button" className={styles.retry} onClick={() => void handleSave()}>
                <RefreshCcw size={14} aria-hidden="true" /> Reintentar guardado
              </button>
            )}
          </div>
        )}
        <p className={styles.saveStatus} data-state={saveState === "idle" && dirty ? "dirty" : saveState} role="status" aria-live="polite">{status}</p>
        <div className={styles.footerActions}>
          {step < STEPS.length - 1 && (
            <button type="button" className={styles.next} onClick={() => setStep((step + 1) as StepIndex)}>
              Siguiente: {STEPS[step + 1].label}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          <button
            onClick={() => void handleSave()}
            disabled={isUploading || saving || !available}
            aria-busy={saving || undefined}
            className={styles.save}
            type="button"
          >
            {isUploading ? "Subiendo imagen..." : saving ? "Guardando…" : "Guardar y continuar"}
          </button>
        </div>
        <p className={styles.footerHint}>Los campos opcionales pueden esperar: puedes guardar desde cualquier paso.</p>
      </div>
    </div>
  );
}
