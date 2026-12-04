"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { defaultPreferences, getJourneyStart, LIFE_PATHS, REALMS, localDate, type ExperiencePreferences, type CycleMode, type LifePath, type Realm } from "@/lib/experience";
import { loadExperience } from "@/lib/experience-store";
import styles from "./SetupPerfil.module.css";
import AvatarUploader from "./AvatarUploader";
import { defaultAvatar, ELEMENT_AVATARS } from "@/lib/avatars";

/** Fecha local de hoy como AAAA-MM-DD, el formato de input[type=date]. */
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// El formulario se recorre por pasos para que no se convierta en una columna interminable.
const STEPS = [
  { id: "identidad", label: "Identidad" },
  { id: "ciclo", label: "Tu ciclo" },
  { id: "camino", label: "Mi Camino" },
] as const;
type StepIndex = 0 | 1 | 2;

const MODES: { value: CycleMode; title: string; detail: string }[] = [
  { value: "lunar", title: "Solo ciclo lunar", detail: "Te acompaña la Luna exterior. No guardamos datos de tu cuerpo." },
  { value: "menstrual", title: "Ciclo menstrual", detail: "Tu cuerpo marca el ritmo de tu recorrido." },
  { value: "ambos", title: "Ambos ciclos", detail: "La Luna y tu cuerpo, uno junto al otro." },
];

const PHASE_NAMES = ["Menstruación", "Folicular posmenstrual", "Momento ovulatorio", "Lútea"];

export default function SetupPerfil() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [userId, setUserId] = useState("");
  const [preferences, setPreferences] = useState<ExperiencePreferences>(defaultPreferences());
  const [available, setAvailable] = useState(true);
  const patch = (value: Partial<ExperiencePreferences>) => setPreferences(current => ({ ...current, ...value }));
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok?: boolean; field?: "fecha" } | null>(null);
  const [step, setStep] = useState<StepIndex>(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const router = useRouter();

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.replace("/auth/login");
        return;
      }

      setUserId(user.id);

      const { data: perfil } = await supabase
        .from("perfiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (perfil) {
        setUsername(perfil.display_name || "");
        setEmail(perfil.email || user.email || "");
        setAvatarUrl(perfil.avatar_url || "");
        try {
          const result = await loadExperience(supabase, user.id, perfil.fecha_inicio || null);
          setAvailable(result.available);
          setPreferences({ ...result.preferences, zona_horaria: Intl.DateTimeFormat().resolvedOptions().timeZone });
        } catch { setNotice({ text: "No pudimos cargar tu experiencia. Recarga la página antes de guardar." }); setAvailable(false); }
      }

      setLoading(false);
    };

    void fetchUser().catch(() => { setNotice({ text: "No pudimos cargar tu perfil. Recarga la página para volver a intentarlo." }); setAvailable(false); setLoading(false); });
  }, [router]);

  // Los avisos se muestran en el propio formulario, nunca con alert()/confirm().
  // Si el error pertenece a otro paso, se abre ese paso para que se vea el campo.
  const fail = (text: string, at?: StepIndex, field?: "fecha") => {
    setNotice({ text, field });
    if (at !== undefined) setStep(at);
    setSaving(false);
  };

  const handleSave = async () => {
    if (saving) return;
    setNotice(null);

    if (!available) { fail("La configuración ampliada todavía no está disponible. Inténtalo después de la actualización."); return; }
    if (preferences.modalidad !== "lunar" && !preferences.consentimiento_corporal) { fail("Confirma que deseas guardar voluntariamente la información de tu ciclo.", 1); return; }
    if (preferences.inicio_menstrual && preferences.inicio_menstrual > today()) { fail("Elige hoy o un día anterior.", 1, "fecha"); return; }
    const journeyStart = getJourneyStart(preferences);
    if (journeyStart && journeyStart > today()) { fail("Elige hoy o un día anterior.", 2, "fecha"); return; }
    if (preferences.duracion_ciclo !== null && (!Number.isInteger(preferences.duracion_ciclo) || preferences.duracion_ciclo < 15 || preferences.duracion_ciclo > 120)) { fail("Introduce una duración entre 15 y 120 días, o deja el campo vacío.", 1); return; }
    setSaving(true);
    try {
      const { error } = await supabase.rpc("guardar_experiencia", {
        p_nombre: username, p_avatar: avatarUrl,
        p_preferencias: { ...preferences, recorrido_inicio: journeyStart || today() },
      });
      if (error) { fail("No pudimos guardar tu experiencia. Comprueba la conexión e inténtalo de nuevo."); return; }
    } catch { fail("No pudimos conectar. Tus cambios aún no se han guardado."); return; }
    // El botón sigue en "Guardando…" hasta que carga el dashboard.
    setNotice({ text: "Perfil y ciclo guardados. Entrando en tu espacio…", ok: true });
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

  if (loading)
    return (
      <p className={styles.loading} role="status">
        Cargando tu perfil sagrado...
      </p>
    );

  const mode = MODES.find(option => option.value === preferences.modalidad) ?? MODES[0];
  const path = LIFE_PATHS.find(option => option.id === preferences.camino);
  const summaries = [username.trim() || "Sin nombre", mode.title, path?.name ?? "Sin etapa elegida"];
  const bodyTracking = preferences.modalidad !== "lunar";

  return (
    <div className={styles.form}>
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

        {bodyTracking && (
          <div className={styles.bodyFields}>
            <div className={styles.grid2}>
              <div>
                <label htmlFor="cycle-start">Inicio de tu último ciclo <span>(opcional)</span></label>
                <input id="cycle-start" type="date" max={today()} value={preferences.inicio_menstrual || ""} onChange={e => patch({ inicio_menstrual: e.target.value || null })} className={styles.input} aria-invalid={notice?.field === "fecha" && step === 1} />
              </div>
              <div>
                <label htmlFor="cycle-length">Duración habitual en días <span>(opcional)</span></label>
                <input id="cycle-length" type="number" min="15" max="120" value={preferences.duracion_ciclo ?? ""} onChange={e => patch({ duracion_ciclo: e.target.value ? Number(e.target.value) : null })} className={styles.input} />
              </div>
            </div>
            <p className={styles.help}>Contamos desde la fecha que indiques: si empezaste el día 1 y hoy es día 4, verás el día 4. El recorrido de 28 Lunas se sincroniza con ese inicio.</p>
            <label className={styles.check}><input type="checkbox" checked={preferences.ciclo_irregular} onChange={e => patch({ ciclo_irregular: e.target.checked })} />Mi ciclo es irregular o prefiero no estimarlo</label>
            <label htmlFor="declared-phase">Tu momento de hoy <span>(opcional)</span></label>
            <select id="declared-phase" className={styles.input} value={preferences.fase_declarada_fecha === localDate() ? preferences.fase_declarada || "" : ""} onChange={e => patch({ fase_declarada: (e.target.value || null) as Realm | null, fase_declarada_fecha: e.target.value ? localDate() : null })}>
              <option value="">Fase no determinada</option>{REALMS.map((realm, index) => <option key={realm} value={realm}>{realm} · {PHASE_NAMES[index]}</option>)}
            </select>
            <p className={styles.help}>Es una observación tuya para hoy. El calendario no confirma la ovulación. Las correspondencias con los reinos son simbólicas.</p>
            <label className={`${styles.check} ${styles.consent}`}><input type="checkbox" checked={preferences.consentimiento_corporal} onChange={e => patch({ consentimiento_corporal: e.target.checked })} />Deseo guardar voluntariamente estos datos privados para mi seguimiento. Puedo desactivarlo y borrarlos eligiendo solo ciclo lunar.</label>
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
        <input id="journey-start" type="date" max={today()} className={styles.input} value={getJourneyStart(preferences) || ""} readOnly={bodyTracking && Boolean(preferences.inicio_menstrual)} onChange={e => patch({ recorrido_inicio: e.target.value || null })} aria-describedby="journey-start-help" aria-invalid={notice?.field === "fecha" && step === 2} />
        <p id="journey-start-help" className={styles.help}>{bodyTracking && preferences.inicio_menstrual ? "Usamos el inicio que indicaste en Tu ciclo. Para corregirlo, cambia esa fecha; guardar el perfil no vuelve a empezar en el día 1." : "Elige cuándo comienza tu recorrido simbólico de 28 Lunas. Si lo dejas vacío, comenzará hoy."}</p>
      </section>

      <div className={styles.footer}>
        {!available && <p className={styles.notice} role="alert">La configuración ampliada necesita completar la actualización del servicio. Tu experiencia actual sigue disponible.</p>}
        {notice && (
          <p
            role={notice.ok ? "status" : "alert"}
            className={`${styles.notice} ${notice.ok ? styles.ok : ""}`}
          >
            {notice.text}
          </p>
        )}
        <div className={styles.footerActions}>
          {step < STEPS.length - 1 && (
            <button type="button" className={styles.next} onClick={() => setStep((step + 1) as StepIndex)}>
              Siguiente: {STEPS[step + 1].label}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={isUploading || saving || !available}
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
