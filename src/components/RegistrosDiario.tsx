"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MoreHorizontal, Sparkles, Trash2 } from "lucide-react";
import { contextoVisible } from "@/lib/registroContexto";
import styles from "./RegistrosDiario.module.css";

export interface RegistroDiario {
  id: string;
  fecha: string;
  emociones?: string;
  energia?: number;
  creatividad?: number;
  espiritualidad?: number;
  notas?: string;
  mensaje?: string;
  /** Contexto guardado con el registro (puede faltar en registros anteriores). */
  contexto_ciclo?: unknown;
}

export type DiaArquetipo = { arquetipo: string; elemento: string };

const FASE_COLORS: Record<string, string> = { Agua: "#88e6ef", Fuego: "#ffc37a", Tierra: "#e6c07a", Aire: "#ffe0b0" };

// En español solo va en mayúscula la primera letra ("Viernes, 16 de octubre").
const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

interface Grupo {
  key: string;
  titulo: string;
  registros: RegistroDiario[];
}

/**
 * Agrupa por mes de calendario, conservando el orden. La fecha es lo único que
 * siempre se guardó: agrupar por vuelta con el inicio actual reordenaría el
 * historial cada vez que se corrige la configuración.
 */
function agrupar(registros: RegistroDiario[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const registro of registros) {
    const key = registro.fecha.slice(0, 7);
    const last = grupos[grupos.length - 1];
    if (last?.key === key) last.registros.push(registro);
    else grupos.push({ key, titulo: capitalizar(new Date(`${key}-01T00:00:00Z`).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" })), registros: [registro] });
  }
  return grupos;
}

export default function RegistrosDiario({ registros, fechaInicio, arquetipos, onDelete }: {
  registros: RegistroDiario[];
  fechaInicio: string | null;
  arquetipos: Record<number, DiaArquetipo>;
  /** Recibe también el botón del menú, para devolverle el foco si se cancela. */
  onDelete: (id: string, trigger: HTMLButtonElement | null) => void;
}) {
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // El menú se cierra al pulsar fuera o con Escape.
  useEffect(() => {
    if (!menuAbierto) return;
    const cerrarFuera = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuAbierto(null);
    };
    const cerrarEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      menuRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.focus();
      setMenuAbierto(null);
    };
    document.addEventListener("pointerdown", cerrarFuera);
    document.addEventListener("keydown", cerrarEscape);
    return () => {
      document.removeEventListener("pointerdown", cerrarFuera);
      document.removeEventListener("keydown", cerrarEscape);
    };
  }, [menuAbierto]);

  return (
    <div className={styles.diario}>
      {agrupar(registros).map((grupo) => (
        <section key={grupo.key} className={styles.grupo} aria-labelledby={`grupo-${grupo.key}`}>
          <header className={styles.grupoHeader}>
            <h2 id={`grupo-${grupo.key}`}>{grupo.titulo}</h2>
            <p>{grupo.registros.length} {grupo.registros.length === 1 ? "registro" : "registros"}</p>
          </header>

          <ol className={styles.timeline}>
            {grupo.registros.map((registro) => {
              const contexto = contextoVisible(registro, fechaInicio);
              // Lo guardado se muestra tal cual; lo calculado se marca como tal.
              const arquetipo = contexto ? contexto.arquetipo ?? (contexto.origen === "calculado" ? arquetipos[contexto.dia]?.arquetipo : null) : null;
              const fecha = new Date(`${registro.fecha.slice(0, 10)}T00:00:00Z`);
              const fechaLarga = fecha.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
              const metricas: Array<[string, number | undefined]> = [
                ["Energía", registro.energia], ["Creatividad", registro.creatividad], ["Espiritualidad", registro.espiritualidad],
              ];

              return (
                <li key={registro.id} className={styles.entry} style={{ "--element": contexto ? FASE_COLORS[contexto.fase] : "#eab1c8" } as CSSProperties}>
                  <span className={styles.node} aria-hidden="true" />
                  <article aria-label={`Registro del ${fechaLarga}`}>
                    <header className={styles.entryHeader}>
                      <div>
                        <time dateTime={registro.fecha.slice(0, 10)}>
                          {capitalizar(fecha.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }))}
                        </time>
                        {contexto ? (
                          <p className={styles.context}>
                            <strong>{contexto.etiqueta}</strong> · {contexto.fase}
                            {arquetipo ? ` · ${arquetipo.replace(/^\d+\s*/, "")}` : ""}
                            {contexto.diaCorporal && contexto.diaCorporal !== contexto.dia ? ` · día corporal ${contexto.diaCorporal}` : ""}
                            {contexto.origen === "calculado" && <small className={styles.derived}> · calculado con tu inicio actual</small>}
                          </p>
                        ) : null}
                      </div>

                      <div className={styles.menu} data-menu ref={menuAbierto === registro.id ? menuRef : undefined}>
                        <button
                          type="button"
                          aria-haspopup="menu"
                          aria-expanded={menuAbierto === registro.id}
                          aria-label={`Más opciones para el registro del ${fechaLarga}`}
                          onClick={() => setMenuAbierto((actual) => (actual === registro.id ? null : registro.id))}
                        >
                          <MoreHorizontal size={18} aria-hidden="true" />
                        </button>
                        {menuAbierto === registro.id && (
                          <div role="menu" className={styles.menuList}>
                            <button
                              type="button"
                              role="menuitem"
                              autoFocus
                              onClick={(event) => {
                                const trigger = event.currentTarget.closest("[data-menu]")?.querySelector<HTMLButtonElement>("button[aria-haspopup]") ?? null;
                                setMenuAbierto(null);
                                onDelete(registro.id, trigger);
                              }}
                            >
                              <Trash2 size={15} aria-hidden="true" /> Eliminar registro
                            </button>
                          </div>
                        )}
                      </div>
                    </header>

                    <p className={styles.emotions}>{registro.emociones || "Emociones sin registrar"}</p>

                    <dl className={styles.metrics}>
                      {metricas.map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value ?? "—"}<span aria-hidden="true">/5</span><span className="sr-only"> de 5</span></dd>
                        </div>
                      ))}
                    </dl>

                    {registro.notas && <blockquote className={styles.notes}>{registro.notas}</blockquote>}

                    {registro.mensaje && (
                      <details className={styles.reflection}>
                        <summary>
                          <span className={styles.reflectionLabel}><Sparkles size={14} aria-hidden="true" /> Reflejo de Samari</span>
                          <span className={styles.preview} aria-hidden="true">{registro.mensaje}</span>
                        </summary>
                        <p>{registro.mensaje}</p>
                      </details>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
