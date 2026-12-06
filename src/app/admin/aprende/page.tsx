"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, Eye, PenLine, Plus, Send, Trash2, Undo2, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { ArticleBody, articleHeadings, firstParagraph } from "@/lib/articles/markdown";
import { ARTICLES_TABLE, DEFAULT_AUTHOR, isMissingTable, readingMinutes, slugify, STATUS_LABELS, type Article, type ArticleStatus } from "@/lib/articles/types";
import "./aprende.css";

type Draft = Pick<Article, "titulo" | "slug" | "descripcion" | "categoria" | "busqueda" | "cuerpo" | "portada_url" | "portada_alt" | "autora" | "autora_url" | "estado" | "notas"> & { id?: string; publicado_at: string | null };
type Admin = { user_id: string; display_name: string | null; email: string | null };

const emptyDraft = (): Draft => ({ titulo: "", slug: "", descripcion: "", categoria: "", busqueda: "", cuerpo: "", portada_url: null, portada_alt: "", autora: DEFAULT_AUTHOR, autora_url: null, estado: "borrador", notas: "", publicado_at: null });
const shortDate = (value: string) => new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("es");
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BRAND_SUFFIX = " | Ginergética".length;

function seoChecks(draft: Draft) {
  const query = normalize(draft.busqueda.trim());
  const has = (text: string) => Boolean(query) && normalize(text).includes(query);
  const words = draft.cuerpo.split(/\s+/).filter(Boolean).length;
  const internalLinks = (draft.cuerpo.match(/\]\(\/[^)]*\)/g) ?? []).length;
  const titleLength = draft.titulo.trim().length + BRAND_SUFFIX;
  const descriptionLength = draft.descripcion.trim().length;
  return [
    { ok: Boolean(query), text: "Tiene una búsqueda objetivo" },
    { ok: has(draft.titulo), text: "La búsqueda aparece en el título" },
    { ok: has(draft.descripcion), text: "La búsqueda aparece en la descripción" },
    { ok: has(firstParagraph(draft.cuerpo)), text: "El primer párrafo responde a la búsqueda" },
    { ok: titleLength <= 62, text: `Título de ${titleLength} caracteres en Google (máx. ~60)` },
    { ok: descriptionLength >= 110 && descriptionLength <= 160, text: `Descripción de ${descriptionLength} caracteres (ideal 110–160)` },
    { ok: articleHeadings(draft.cuerpo).length >= 3, text: "Al menos 3 subtítulos (##)" },
    { ok: words >= 600, text: `${words} palabras (recomendado 600 o más)` },
    { ok: internalLinks >= 2, text: `${internalLinks} enlaces a otras páginas de Ginergética (mín. 2)` },
  ];
}

export default function AdminLearnPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [tab, setTab] = useState<"editar" | "vista">("editar");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [{ data, error }, { data: team }] = await Promise.all([
      supabase.from(ARTICLES_TABLE).select("*").order("updated_at", { ascending: false }),
      supabase.from("perfiles").select("user_id, display_name, email").eq("rol", "admin"),
    ]);
    if (error) { setStatus(isMissingTable(error.code) ? "missing" : "error"); return; }
    setArticles((data ?? []) as Article[]);
    setAdmins((team ?? []) as Admin[]);
    setStatus("ready");
  }, []);

  useEffect(() => { void load(); }, [load]);

  const adminName = (id: string | null) => {
    const admin = admins.find(item => item.user_id === id);
    return admin ? admin.display_name || admin.email || "Administradora" : "una administradora";
  };
  const categories = useMemo(() => Array.from(new Set(articles.map(item => item.categoria).filter(Boolean))), [articles]);
  const counts = useMemo(() => ({
    borrador: articles.filter(item => item.estado === "borrador").length,
    revision: articles.filter(item => item.estado === "revision").length,
    publicado: articles.filter(item => item.estado === "publicado").length,
  }), [articles]);
  const current = draft?.id ? articles.find(item => item.id === draft.id) : undefined;
  const checks = draft ? seoChecks(draft) : [];

  function open(article?: Article) {
    setNotice(null);
    setTab("editar");
    setSlugTouched(Boolean(article));
    setDraft(article ? { ...article } : emptyDraft());
  }

  function update(changes: Partial<Draft>) {
    if (!draft) return;
    const next = { ...draft, ...changes };
    if ("titulo" in changes && !slugTouched && !draft.publicado_at) next.slug = slugify(changes.titulo ?? "");
    setDraft(next);
  }

  async function save(estado: ArticleStatus = draft?.estado ?? "borrador") {
    if (!draft) return;
    const payload = {
      titulo: draft.titulo.trim(), slug: draft.slug.trim(), descripcion: draft.descripcion.trim(), categoria: draft.categoria.trim(),
      busqueda: draft.busqueda.trim(), cuerpo: draft.cuerpo.trim(), portada_url: draft.portada_url?.trim() || null, portada_alt: draft.portada_alt.trim(),
      autora: draft.autora.trim() || DEFAULT_AUTHOR, autora_url: draft.autora_url?.trim() || null, notas: draft.notas.trim(), estado,
    };
    if (!payload.titulo || !SLUG.test(payload.slug)) { setNotice({ error: true, text: "Revisa el título y la dirección: la dirección solo admite minúsculas, números y guiones." }); return; }
    if (estado === "publicado" && (!payload.descripcion || !payload.cuerpo)) { setNotice({ error: true, text: "Para publicar, el artículo necesita descripción y contenido." }); return; }
    setSaving(true);
    const result = draft.id
      ? await supabase.from(ARTICLES_TABLE).update(payload).eq("id", draft.id).select("*").single()
      : await supabase.from(ARTICLES_TABLE).insert(payload).select("*").single();
    setSaving(false);
    if (result.error) {
      const text = result.error.code === "23505" ? "Ya existe un artículo con esa dirección. Cambia la dirección e inténtalo de nuevo."
        : result.error.message.includes("ya publicado") ? "La dirección de un artículo ya publicado no se puede cambiar."
        : "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";
      setNotice({ error: true, text });
      return;
    }
    const saved = result.data as Article;
    setDraft({ ...saved });
    setSlugTouched(true);
    const messages: Record<ArticleStatus, string> = {
      borrador: draft.estado === "publicado" ? "Artículo retirado de la web. Ha vuelto a borrador." : "Borrador guardado.",
      revision: draft.estado === "revision" ? "Cambios guardados." : draft.estado === "publicado" ? "Artículo retirado de la web y pendiente de revisión." : "Enviado a revisión.",
      publicado: draft.estado === "publicado" ? "Cambios publicados. Pueden tardar hasta 5 minutos en verse en la web." : "Artículo publicado. Puede tardar hasta 5 minutos en aparecer en la web.",
    };
    setNotice({ text: messages[estado] });
    void load();
  }

  function publish() {
    if (!draft) return;
    const author = draft.autora.trim() || DEFAULT_AUTHOR;
    if (!window.confirm(`¿Confirmas que ${author} ha revisado y aprueba este artículo?\n\nSe publicará en /aprende/${draft.slug} y quedará registrada tu aprobación.`)) return;
    void save("publicado");
  }

  async function remove() {
    if (!draft?.id || !window.confirm(`¿Eliminar «${draft.titulo}»? No se puede deshacer.${draft.estado === "publicado" ? "\n\nEstá publicado: su dirección dejará de existir." : ""}`)) return;
    setSaving(true);
    const { error } = await supabase.from(ARTICLES_TABLE).delete().eq("id", draft.id);
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo eliminar. Inténtalo de nuevo." }); return; }
    setNotice({ text: "Artículo eliminado." });
    setDraft(null);
    void load();
  }

  function submit(event: FormEvent) { event.preventDefault(); void save(); }

  if (draft) return <main className="admin-page learn">
    <header className="admin-heading">
      <div>
        <button type="button" className="learn-back" onClick={() => { setDraft(null); setNotice(null); }}><ArrowLeft size={15} aria-hidden="true" /> Todos los artículos</button>
        <h1>{draft.titulo || "Nuevo artículo"}</h1>
        <p className="admin-subtitle"><span className={`learn-status is-${draft.estado}`}>{STATUS_LABELS[draft.estado]}</span>
          {current?.revisado_at && current.estado === "publicado" && <> Aprobado por {adminName(current.revisado_por)} el {shortDate(current.revisado_at)}.</>}
          {draft.estado === "publicado" && <> <Link href={`/aprende/${draft.slug}`} target="_blank">Ver en la web <ExternalLink size={13} aria-hidden="true" /></Link></>}
        </p>
      </div>
    </header>

    {notice && <div role={notice.error ? "alert" : "status"} className={`admin-notice ${notice.error ? "error" : ""}`}>{notice.text}</div>}

    <form className="learn-editor" onSubmit={submit}>
      <div className="learn-main">
        <div className="learn-tabs" role="group" aria-label="Modo">
          <button type="button" aria-pressed={tab === "editar"} onClick={() => setTab("editar")}><PenLine size={15} aria-hidden="true" /> Editar</button>
          <button type="button" aria-pressed={tab === "vista"} onClick={() => setTab("vista")}><Eye size={15} aria-hidden="true" /> Vista previa</button>
        </div>
        {tab === "editar" ? <div className="admin-fields">
          <label className="wide">Título<input required maxLength={120} value={draft.titulo} onChange={event => update({ titulo: event.target.value })} placeholder="Ej.: Fases del ciclo menstrual: qué pasa en cada una" /></label>
          <label className="wide">Dirección
            <span className="learn-slug"><span>/aprende/</span><input required maxLength={90} value={draft.slug} disabled={Boolean(draft.publicado_at)} onChange={event => { setSlugTouched(true); update({ slug: slugify(event.target.value) }); }} /></span>
            <small>{draft.publicado_at ? "Ya se publicó: la dirección no cambia para no romper enlaces ni perder posición en Google." : "Se rellena a partir del título. Corta y con la búsqueda principal."}</small>
          </label>
          <label className="wide">Descripción para Google<textarea rows={3} maxLength={220} value={draft.descripcion} onChange={event => update({ descripcion: event.target.value })} placeholder="Una o dos frases que resuman el artículo e inviten a leerlo." /><small>{draft.descripcion.trim().length} caracteres · ideal entre 110 y 160</small></label>
          <label>Búsqueda objetivo<input maxLength={120} value={draft.busqueda} onChange={event => update({ busqueda: event.target.value })} placeholder="Ej.: fases del ciclo menstrual" /></label>
          <label>Categoría<input list="learn-categories" maxLength={60} value={draft.categoria} onChange={event => update({ categoria: event.target.value })} placeholder="Ej.: Ciclo menstrual" /></label>
          <label className="wide">Contenido
            <textarea className="learn-body" rows={24} maxLength={60000} value={draft.cuerpo} onChange={event => update({ cuerpo: event.target.value })} />
            <small>Formato: <code>## Subtítulo</code>, <code>### Apartado</code>, <code>- lista</code>, <code>1. lista numerada</code>, <code>&gt; cita</code>, <code>**negrita**</code>, <code>*cursiva*</code>, <code>[texto](/recursos)</code> para enlaces. Deja una línea en blanco entre párrafos.</small>
          </label>
          <label>Autora<input maxLength={80} value={draft.autora} onChange={event => update({ autora: event.target.value })} /></label>
          <label>Web de la autora (opcional)<input type="url" value={draft.autora_url ?? ""} onChange={event => update({ autora_url: event.target.value || null })} placeholder="https://…" /></label>
          <label>Imagen de portada (opcional)<input type="url" value={draft.portada_url ?? ""} onChange={event => update({ portada_url: event.target.value || null })} placeholder="https://…" /></label>
          <label>Descripción de la imagen<input maxLength={200} value={draft.portada_alt} onChange={event => update({ portada_alt: event.target.value })} placeholder="Qué se ve en la imagen" /></label>
          <label className="wide">Notas de revisión (solo las ve el equipo)<textarea rows={4} maxLength={4000} value={draft.notas} onChange={event => update({ notas: event.target.value })} placeholder="Qué falta comprobar, fuentes, cambios pedidos…" /></label>
        </div> : <div className="learn-preview">
          {draft.categoria && <p className="admin-eyebrow">{draft.categoria}</p>}
          <h2 className="learn-preview-title">{draft.titulo || "Sin título"}</h2>
          {draft.descripcion && <p className="learn-preview-lead">{draft.descripcion}</p>}
          <p className="learn-preview-byline">Por {draft.autora || DEFAULT_AUTHOR} · {readingMinutes(draft.cuerpo)} min de lectura</p>
          <div className="learn-preview-body"><ArticleBody markdown={draft.cuerpo} /></div>
        </div>}
        <datalist id="learn-categories">{categories.map(category => <option key={category} value={category} />)}</datalist>
      </div>

      <aside className="learn-side">
        <section className="admin-card">
          <h2>Publicación</h2>
          <ol className="learn-flow">
            {(["borrador", "revision", "publicado"] as ArticleStatus[]).map(step => <li key={step} data-active={draft.estado === step}>{STATUS_LABELS[step]}</li>)}
          </ol>
          <div className="learn-actions">
            <button type="submit" className="admin-button" disabled={saving}>{saving ? "Guardando…" : draft.estado === "publicado" ? "Guardar y mantener publicado" : "Guardar"}</button>
            {draft.estado === "borrador" && <button type="button" className="admin-button primary" disabled={saving} onClick={() => void save("revision")}><Send size={15} aria-hidden="true" /> Enviar a revisión</button>}
            {draft.estado === "revision" && <button type="button" className="admin-button primary" disabled={saving} onClick={publish}><Check size={15} aria-hidden="true" /> Aprobar y publicar</button>}
            {draft.estado === "revision" && <button type="button" className="admin-button" disabled={saving} onClick={() => void save("borrador")}><Undo2 size={15} aria-hidden="true" /> Devolver a borrador</button>}
            {draft.estado === "publicado" && <button type="button" className="admin-button" disabled={saving} onClick={() => { if (window.confirm("¿Retirar el artículo de la web? Volverá a revisión.")) void save("revision"); }}><Undo2 size={15} aria-hidden="true" /> Retirar de la web</button>}
            {draft.id && <button type="button" className="admin-button danger" disabled={saving} onClick={() => void remove()}><Trash2 size={15} aria-hidden="true" /> Eliminar</button>}
          </div>
          <p className="learn-hint">Solo se publica lo que la autora ha revisado. Al aprobar queda registrado quién lo hizo y cuándo.</p>
        </section>
        <section className="admin-card">
          <h2>SEO</h2>
          <ul className="learn-checks">{checks.map(check => <li key={check.text} data-ok={check.ok}>{check.ok ? <Check size={14} aria-label="Cumple" /> : <X size={14} aria-label="Pendiente" />}{check.text}</li>)}</ul>
        </section>
      </aside>
    </form>
  </main>;

  return <main className="admin-page learn">
    <header className="admin-heading">
      <div><p className="admin-eyebrow">Contenido público</p><h1>Aprende.</h1><p className="admin-subtitle">Artículos para atraer a quien busca en Google. Se publican en <Link href="/aprende" target="_blank">/aprende</Link> cuando la autora los aprueba.</p></div>
      <button className="admin-button primary" onClick={() => open()} disabled={status !== "ready"}><Plus size={16} aria-hidden="true" /> Nuevo artículo</button>
    </header>

    {notice && <div role={notice.error ? "alert" : "status"} className={`admin-notice ${notice.error ? "error" : ""}`}>{notice.text}</div>}

    {status === "loading" ? <div className="admin-empty" role="status">Cargando artículos…</div>
      : status === "missing" ? <div className="admin-notice error" role="alert">Falta crear la tabla de artículos: aplica la migración <code>202612060001_articulos.sql</code> en Supabase.</div>
      : status === "error" ? <div className="admin-notice error" role="alert">No pudimos cargar los artículos. <button className="admin-button" onClick={() => { setStatus("loading"); void load(); }}>Reintentar</button></div>
      : <>
        <section className="admin-stats learn-stats" aria-label="Resumen">
          <div className="admin-stat"><span>Borradores</span><strong>{counts.borrador}</strong><small>En preparación</small></div>
          <div className="admin-stat"><span>En revisión</span><strong>{counts.revision}</strong><small>Esperan la aprobación de la autora</small></div>
          <div className="admin-stat"><span>Publicados</span><strong>{counts.publicado}</strong><small>Visibles en Google</small></div>
        </section>
        <section className="admin-panel">
          {articles.length ? <div className="admin-table-scroll"><table className="admin-table">
            <thead><tr><th scope="col">Artículo</th><th scope="col">Búsqueda</th><th scope="col">Estado</th><th scope="col">Actualizado</th></tr></thead>
            <tbody>{articles.map(article => <tr key={article.id}>
              <td><button type="button" className="learn-title" onClick={() => open(article)}>{article.titulo}</button><small className="learn-path">/aprende/{article.slug}</small></td>
              <td data-label="Búsqueda">{article.busqueda || "—"}</td>
              <td data-label="Estado"><span className={`learn-status is-${article.estado}`}>{STATUS_LABELS[article.estado]}</span>{article.estado === "publicado" && article.revisado_at && <small className="learn-path">Aprobado por {adminName(article.revisado_por)}</small>}</td>
              <td data-label="Actualizado">{shortDate(article.updated_at)}</td>
            </tr>)}</tbody>
          </table></div> : <div className="admin-empty">Todavía no hay artículos. Empieza por uno que responda a una pregunta que te hagan a menudo.</div>}
        </section>
      </>}
  </main>;
}
