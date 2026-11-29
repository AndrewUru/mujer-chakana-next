"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { defaultPreferences, LIFE_PATHS, REALMS, localDate, type ExperiencePreferences, type CycleMode, type LifePath, type Realm } from "@/lib/experience";
import { loadExperience } from "@/lib/experience-store";
import styles from "./SetupPerfil.module.css";
import AvatarUploader from "./AvatarUploader";
import { ELEMENT_AVATARS } from "@/lib/avatars";

/** Fecha local de hoy como AAAA-MM-DD, el formato de input[type=date]. */
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function SetupPerfil() {
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [userId, setUserId] = useState("");
  const [preferences, setPreferences] = useState<ExperiencePreferences>(defaultPreferences());
  const [available, setAvailable] = useState(true);
  const patch = (value: Partial<ExperiencePreferences>) => setPreferences(current => ({ ...current, ...value }));
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok?: boolean; field?: "fecha" } | null>(null);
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
  const fail = (text: string, field?: "fecha") => {
    setNotice({ text, field });
    setSaving(false);
  };

  const handleSave = async () => {
    if (saving) return;
    setNotice(null);

    if (!available) { fail("La configuración ampliada todavía no está disponible. Inténtalo después de la actualización."); return; }
    if (preferences.modalidad !== "lunar" && !preferences.consentimiento_corporal) { fail("Confirma que deseas guardar voluntariamente la información de tu ciclo."); return; }
    if ((preferences.inicio_menstrual && preferences.inicio_menstrual > today()) || (preferences.recorrido_inicio && preferences.recorrido_inicio > today())) { fail("Elige hoy o un día anterior.", "fecha"); return; }
    if (preferences.duracion_ciclo !== null && (!Number.isInteger(preferences.duracion_ciclo) || preferences.duracion_ciclo < 15 || preferences.duracion_ciclo > 120)) { fail("Introduce una duración entre 15 y 120 días, o deja el campo vacío."); return; }
    setSaving(true);
    try {
      const { error } = await supabase.rpc("guardar_experiencia", {
        p_nombre: username, p_avatar: avatarUrl,
        p_preferencias: { ...preferences, recorrido_inicio: preferences.recorrido_inicio || today() },
      });
      if (error) { fail("No pudimos guardar tu experiencia. Comprueba la conexión e inténtalo de nuevo."); return; }
    } catch { fail("No pudimos conectar. Tus cambios aún no se han guardado."); return; }
    // El botón sigue en "Guardando…" hasta que carga el dashboard.
    setNotice({ text: "Perfil y ciclo guardados. Entrando en tu espacio…", ok: true });
    router.push("/dashboard");
  };

  if (loading)
    return (
      <p className={styles.loading} role="status">
        Cargando tu perfil sagrado...
      </p>
    );

  return (
    <div className={styles.form}>
      <div className="relative z-10">
        <label htmlFor="profile-name">
          Tu nombre o seudónimo
        </label>
        <input
          id="profile-name"
          autoComplete="nickname"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={styles.input}
        />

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

        {avatarUrl && (
          <Image
            src={avatarUrl}
            alt="Avatar"
            width={96}
            height={96}
            className={styles.avatar}
          />
        )}

        <fieldset className={styles.preferences}>
          <legend>Honra tu naturaleza cíclica</legend>
          <p className={styles.help}>Elige cómo quieres acompañarte. No necesitas menstruar para usar este espacio.</p>
          <label htmlFor="cycle-mode">Tu acompañamiento</label>
          <select id="cycle-mode" className={styles.input} value={preferences.modalidad} onChange={e => patch({ modalidad: e.target.value as CycleMode })}>
            <option value="lunar">Solo ciclo lunar</option><option value="menstrual">Ciclo menstrual</option><option value="ambos">Ambos ciclos</option>
          </select>
          {preferences.modalidad !== "lunar" && <>
            <label htmlFor="cycle-start">Inicio de tu último ciclo menstrual (opcional)</label>
            <input id="cycle-start" type="date" max={today()} value={preferences.inicio_menstrual || ""} onChange={e => patch({ inicio_menstrual: e.target.value || null })} className={styles.input} aria-invalid={notice?.field === "fecha"} />
            <p className={styles.help}>Puedes corregir la fecha si tu ciclo se adelanta o retrasa. Tu recorrido de 28 Lunas se conserva.</p>
            <label htmlFor="cycle-length">Duración habitual en días (opcional)</label>
            <input id="cycle-length" type="number" min="15" max="120" value={preferences.duracion_ciclo ?? ""} onChange={e => patch({ duracion_ciclo: e.target.value ? Number(e.target.value) : null })} className={styles.input} />
            <label className={styles.check}><input type="checkbox" checked={preferences.ciclo_irregular} onChange={e => patch({ ciclo_irregular: e.target.checked })} />Mi ciclo es irregular o prefiero no estimarlo</label>
            <label htmlFor="declared-phase">Tu momento de hoy (opcional)</label>
            <select id="declared-phase" className={styles.input} value={preferences.fase_declarada_fecha === localDate() ? preferences.fase_declarada || "" : ""} onChange={e => patch({ fase_declarada: (e.target.value || null) as Realm | null, fase_declarada_fecha: e.target.value ? localDate() : null })}>
              <option value="">Fase no determinada</option>{REALMS.map((realm, index) => <option key={realm} value={realm}>{realm} · {["Menstruación", "Folicular posmenstrual", "Momento ovulatorio", "Lútea"][index]}</option>)}
            </select>
            <p className={styles.help}>Es una observación tuya para hoy. El calendario no confirma la ovulación. Las correspondencias con los reinos son simbólicas.</p>
            <label className={styles.check}><input type="checkbox" checked={preferences.consentimiento_corporal} onChange={e => patch({ consentimiento_corporal: e.target.checked })} />Deseo guardar voluntariamente estos datos privados para mi seguimiento. Puedo desactivarlo y borrarlos eligiendo solo ciclo lunar.</label>
          </>}
        </fieldset>
        <fieldset className={styles.preferences}>
          <legend>Mi Camino e intención</legend>
          <label htmlFor="life-path">La etapa con la que te identificas (opcional)</label>
          <select id="life-path" className={styles.input} value={preferences.camino || ""} onChange={e => patch({ camino: (e.target.value || null) as LifePath | null })}>
            <option value="">Sin selección</option>{LIFE_PATHS.map(path => <option key={path.id} value={path.id}>{path.name}</option>)}
          </select>
          <p className={styles.help}>Puedes cambiar o eliminar tu selección. No depende de tu edad ni exige maternidad biológica.</p>
          <label htmlFor="intention">Mi intención (opcional)</label>
          <textarea id="intention" className={styles.input} maxLength={500} value={preferences.intencion} onChange={e => patch({ intencion: e.target.value })} />
          <label htmlFor="journey-start">Inicio del recorrido de 28 Lunas</label>
          <input id="journey-start" type="date" max={today()} className={styles.input} value={preferences.recorrido_inicio || ""} onChange={e => patch({ recorrido_inicio: e.target.value || null })} />
          <p className={styles.help}>Un recorrido simbólico independiente de la Luna y de tu ciclo corporal. Si lo dejas vacío, comenzará hoy. Puedes guardar sin completar los campos opcionales.</p>
        </fieldset>
        {!available && <p className={styles.notice} role="alert">La configuración ampliada necesita completar la actualización del servicio. Tu experiencia actual sigue disponible.</p>}
        {notice && (
          <p
            role={notice.ok ? "status" : "alert"}
            className={`${styles.notice} ${notice.ok ? styles.ok : ""}`}
          >
            {notice.text}
          </p>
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
    </div>
  );
}
