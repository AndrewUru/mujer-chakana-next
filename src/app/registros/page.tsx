"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { loadExperience } from "@/lib/experience-store";
import { getJourneyStart } from "@/lib/experience";
import styles from "./registros.module.css";
import DiaryDownload from "@/components/DiaryDownload";
import RitmoPorFase from "@/components/RitmoPorFase";
import RegistrosDiario, { type DiaArquetipo, type RegistroDiario } from "@/components/RegistrosDiario";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";

// La fecha se guarda como AAAA-MM-DD (UTC): agruparla en UTC evita que el día 1
// de cada mes caiga en el mes anterior en husos horarios de América.
const mesDe = (fecha: string) =>
  new Date(fecha).toLocaleString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

// ---- Modal de confirmación ----

function ConfirmModal({
  mensaje,
  onConfirmar,
  onCancelar,
}: {
  mensaje: string;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} onCancel={onCancelar} aria-labelledby="delete-title">
      <p className={styles.eyebrow}>Tu diario personal</p>
      <h2 id="delete-title">¿Eliminar este registro?</h2>
      <p>{mensaje}</p>
      <div className={styles.actions}>
        <button type="button" onClick={onCancelar} autoFocus>Conservar</button>
        <button type="button" onClick={onConfirmar} className={styles.danger}>Sí, eliminar</button>
      </div>
    </dialog>
  );
}

// ---- Página principal ----

type Registro = RegistroDiario;

export default function RegistroPage() {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [mesSeleccionado, setMesSeleccionado] = useState<string>("todos");
  const router = useRouter();
  const [registroAEliminar, setRegistroAEliminar] = useState<string | null>(
    null
  );
  const [mostrandoConfirmacion, setMostrandoConfirmacion] = useState(false);
  // Contexto del ciclo: se calcula con la fecha de inicio actual del perfil.
  const [fechaInicio, setFechaInicio] = useState<string | null>(null);
  const [arquetipos, setArquetipos] = useState<Record<number, DiaArquetipo>>({});

  const [attempt, setAttempt] = useState(0);
  const [contextWarning, setContextWarning] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    async function fetchRegistros() {
      setLoading(true);
      setErrorMessage("");
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      // Un fallo de red no es una sesión cerrada: se ofrece reintentar.
      if (authError && isAuthRetryableFetchError(authError)) throw authError;
      if (!user) {
        router.push("/");
        return;
      }

      const [{ data, error }, { data: perfil, error: perfilError }, { data: dias, error: diasError }] = await Promise.all([
        supabase
          .from("registros")
          .select("*")
          .eq("user_id", user.id)
          .order("fecha", { ascending: false }),
        supabase.from("perfiles").select("fecha_inicio").eq("user_id", user.id).maybeSingle(),
        supabase.from("mujer_chakana").select("dia_ciclo, arquetipo, elemento"),
      ]);
      if (error) throw error;

      // El contexto es secundario: sin él, los registros se muestran igualmente.
      let inicio: string | null = null;
      let contextFailed = Boolean(perfilError || diasError);
      try {
        const { preferences } = await loadExperience(supabase, user.id, perfil?.fecha_inicio ?? null);
        inicio = getJourneyStart(preferences);
      } catch { contextFailed = true; }

      if (!active) return;
      setRegistros(data || []);
      setFechaInicio(inicio);
      setArquetipos(Object.fromEntries((dias ?? []).map((dia) => [dia.dia_ciclo, dia])));
      setContextWarning(contextFailed);
      setLoading(false);
    }

    void fetchRegistros().catch((error) => {
      console.error("Error cargando registros", error);
      if (active) { setErrorMessage("No pudimos cargar tus registros. Comprueba la conexión: tus registros siguen guardados."); setLoading(false); }
    });
    return () => { active = false; };
  }, [router, attempt]);

  // Agrupa meses disponibles
  const mesesDisponibles = Array.from(new Set(registros.map((r) => mesDe(r.fecha))));

  // Filtrar por mes
  const registrosFiltrados =
    mesSeleccionado === "todos"
      ? registros
      : registros.filter((r) => mesDe(r.fecha) === mesSeleccionado);

  // ----- Pedir confirmación antes de eliminar -----
  // Si se cancela, el foco vuelve al menú del registro desde el que se abrió.
  const volverFoco = useRef<HTMLButtonElement | null>(null);
  function pedirConfirmacion(id: string, trigger: HTMLButtonElement | null) {
    volverFoco.current = trigger;
    setRegistroAEliminar(id);
    setMostrandoConfirmacion(true);
  }
  function cancelarEliminacion() {
    setMostrandoConfirmacion(false);
    requestAnimationFrame(() => volverFoco.current?.focus());
  }

  // ----- Eliminar registro -----
  async function eliminarRegistro(id: string) {
    setDeleteError("");
    const { error } = await supabase.from("registros").delete().eq("id", id);

    if (error) {
      console.error("Error eliminando el registro:", error.message);
      setMostrandoConfirmacion(false);
      setDeleteError("No se pudo eliminar el registro. Sigue guardado; inténtalo de nuevo.");
      return;
    }

    setRegistros((prev) => prev.filter((r) => r.id !== id));
    setMostrandoConfirmacion(false);
  }

  return (
    <main className={styles.page} data-field-surface="dark">
      <Image src="/agua-ui.webp" alt="" fill priority sizes="100vw" className={styles.backdrop} />
      <div className={styles.veil} aria-hidden="true" />
      <div className={styles.content}>
        <nav className={styles.topline}><Link href="/dashboard">Ginergética / Observatorio</Link><span>Archivo personal</span></nav>
        <header className={styles.hero}>
          <div><p className={styles.eyebrow}>Lo que sientes deja huella</p><h1>La memoria<br /><em>de tu ciclo.</em></h1></div>
          <div className={styles.intro}><p>Cada registro guarda una parte de ti. Vuelve a tus palabras, reconoce tus ritmos y descubre lo que cambia con cada vuelta.</p><Link href="/dashboard">Volver a mi día <ArrowUpRight size={17} /></Link></div>
        </header>
        <div className={styles.toolbar}>
          <p aria-live="polite"><strong>{loading ? "—" : registrosFiltrados.length}</strong> {registrosFiltrados.length === 1 ? "momento guardado" : "momentos guardados"}</p>
          <label htmlFor="registros-mes">Explorar por mes<select id="registros-mes" onChange={(e) => setMesSeleccionado(e.target.value)} value={mesSeleccionado} disabled={loading || Boolean(errorMessage)}><option value="todos">Todos los meses</option>{mesesDisponibles.map(mes => <option key={mes} value={mes}>{mes}</option>)}</select></label>
        </div>
        {!loading && !errorMessage && <><div className="py-5 underline"><DiaryDownload /></div>
        <RitmoPorFase registros={registrosFiltrados} periodo={mesSeleccionado} fechaInicio={fechaInicio} /></>}
        {deleteError && <p className={styles.error} role="alert">{deleteError}</p>}
        {contextWarning && !errorMessage && <p className={styles.error} role="status">No pudimos cargar el contexto de tu ciclo. Tus registros se muestran con su fecha; los días guardados se mantienen.</p>}
        {errorMessage ? (
          <div className={styles.empty} role="alert"><h2>Tu diario no se pudo abrir.</h2><p>{errorMessage}</p><button type="button" className={styles.retry} onClick={() => setAttempt((value) => value + 1)}>Volver a intentarlo</button></div>
        ) : loading ? <div className={styles.empty} role="status">Abriendo tu diario...</div> : registrosFiltrados.length === 0 ? (
          <div className={styles.empty}>{registros.length ? <BookOpen size={32} /> : <Image src="/estados/diario-vacio.webp" alt="" width={1200} height={800} sizes="(max-width: 520px) 90vw, 420px" className={styles.emptyArt} />}<h2>{registros.length ? "Este mes espera tus palabras." : "Tu historia empieza con un día."}</h2><p>{registros.length ? "Prueba otro mes para volver a tus registros." : "Registra cómo te sientes desde tu espacio personal."}</p><Link href="/dashboard">Ir a mi espacio <ArrowUpRight size={16} /></Link></div>
        ) : <RegistrosDiario registros={registrosFiltrados} fechaInicio={fechaInicio} arquetipos={arquetipos} onDelete={pedirConfirmacion} />}
        <aside className={styles.support}><Link href="/guias">Acompañar tu recorrido ↗</Link><p>Puedes explorar los acompañamientos publicados cuando quieras profundizar en tu camino.</p></aside>
      </div>
      {mostrandoConfirmacion && registroAEliminar && <ConfirmModal mensaje="Esta acción no se puede deshacer. Puedes conservarlo y volver a leerlo cuando quieras." onConfirmar={() => eliminarRegistro(registroAEliminar)} onCancelar={cancelarEliminacion} />}
    </main>
  );
}
