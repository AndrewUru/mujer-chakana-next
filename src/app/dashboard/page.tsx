"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AmbientControl, Fireflies, useAmbientMotion } from "@/components/AmbientMotion";
import { useScroll } from "framer-motion";
import { ArrowRight, CalendarDays, CheckCircle2, ChevronDown, Moon, PenLine, Sparkles } from "lucide-react";
import { getLunarImageForDate } from "@/lib/lunarImages";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { useToast } from "@/components/Toast";

import QuickNav from "@/components/QuickNav";
import ExperienceSummary from "@/components/ExperienceSummary";
import DailyMoment from "@/components/DailyMoment";
import { defaultPreferences, experienceAt, localDate, SYMBOLIC_DAYS, type ExperiencePreferences } from "@/lib/experience";
import { loadExperience } from "@/lib/experience-store";
import { getVerifiedUser } from "@/lib/authFlow";
import { GlassCard, PrimaryAction } from "@/components/ui/AppPrimitives";
import BrandLogo from "@/components/ui/BrandLogo";
import AuthButton from "@/components/AuthButton";
import { EstadoCiclo, Recurso } from "@/types/index";

import styles from "./dashboard.module.css";


// PostgREST: .single() sin filas. Es un estado válido, no un error de carga.
const NO_ROWS = "PGRST116";
const pending = () => <p role="status">Cargando…</p>;
const JourneyScene = dynamic(() => import("@/components/DashboardJourneyScene"), { ssr: false });
const Moonboard = dynamic(() => import("@/components/Moonboard"), { loading: pending });
const CicloResumen = dynamic(() => import("@/components/CicloResumen"), { loading: pending });
const WeeklyArchetypes = dynamic(() => import("@/components/WeeklyArchetypes"), { loading: pending });
const RecursosList = dynamic(() => import("@/components/RecursosList"), { loading: pending });
const RegistroSheet = dynamic(() => import("@/components/RegistroSheet"), { loading: pending });
interface Perfil { display_name: string; avatar_url: string | null; fecha_inicio: string | null; suscripcion_activa?: boolean; }
const panels = [
  { id: "ciclo", label: "Mi ciclo", symbol: "ciclo" },
  { id: "moonboard", label: "Moonboard", symbol: "moonboard" },
  { id: "arquetipos", label: "Arquetipos", symbol: "arquetipos" },
  { id: "recursos", label: "Recursos", symbol: "biblioteca" },
] as const;
type DashboardPanel = typeof panels[number]["id"];
const accents: Record<string, string> = { agua: "#88e6ef", fuego: "#ffc37a", tierra: "#e6c07a", aire: "#ffe0b0", cielo: "#ffe0b0" };
const normalizeElement=(value?:string|null)=>(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();


export default function DashboardPage() {
 const router=useRouter();
 const ambient = useAmbientMotion();
 const still = !ambient.enabled;
 const { scrollYProgress } = useScroll();
 const {ToastContainer}=useToast();
 const [expanded, setExpanded] = useState(false);
 const [active, setActive] = useState<DashboardPanel | null>(null);
 const panelRef = useRef<HTMLElement>(null);
 const exploreRef = useRef<HTMLDivElement>(null);
 const [userName,setUserName]=useState<string|null>(null);
 // Null cuando faltan datos: nunca se muestra un día 1 ficticio.
 const [day,setDay]=useState<number|null>(null);
 const [preferences,setPreferences]=useState<ExperiencePreferences>(defaultPreferences());
 const [estadoCiclo,setEstadoCiclo]=useState<EstadoCiclo|null>(null);
 const [recursosData,setRecursosData]=useState<Recurso[] | null>(null);
 const [journeyStart,setJourneyStart]=useState<string|null>(null);
 const [recursosError,setRecursosError]=useState(false);
 const [userId,setUserId]=useState<string|null>(null);
 const [perfil,setPerfil]=useState<Perfil|null>(null);
 const [loading,setLoading]=useState(true);
 const [loadingMessage,setLoadingMessage]=useState("Abriendo tu espacio personal…");
 const [loadError,setLoadError]=useState(false);
 const [registeredToday,setRegisteredToday]=useState(false);
 // La hoja se monta al abrirla por primera vez y se conserva (con su borrador) hasta guardar.
 const [sheet,setSheet]=useState({mounted:false,open:false,key:0,saved:false});
 const openSheet=()=>setSheet(current=>({...current,mounted:true,open:true}));
 const closeSheet=()=>setSheet(current=>current.saved?{mounted:false,open:false,key:current.key+1,saved:false}:{...current,open:false});
 useEffect(() => {
   if (loading || loadError) return;
   function followAnchor() {
     const hash = window.location.hash;
     if (hash === "#journey-registro") {
       setSheet(current => ({ ...current, mounted: true, open: true }));
       return;
     }
     const panel = panels.find(item => hash === "#journey-" + item.id);
     setExpanded(Boolean(panel));
     setActive(panel?.id ?? null);
     if (hash === "#journey-inicio") window.scrollTo(0, 0);
   }
   followAnchor();
   window.addEventListener("hashchange", followAnchor);
   return () => window.removeEventListener("hashchange", followAnchor);
 }, [loading, loadError]);

 useEffect(() => {
   if (!expanded) return;
   const target = active ? panelRef.current : exploreRef.current;
   if (active) target?.focus({ preventScroll: true });
   target?.scrollIntoView({ behavior: still ? "instant" : "smooth", block: "start" });
 }, [active, expanded, still]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
    setLoadingMessage("Conectando con tu perfil...");

    // Renueva un token caducado y, si no se puede, cierra la sesión local: así no
    // hay bucle entre /dashboard y la portada.
    const { user, error: authError } = await getVerifiedUser(supabase);

    // Un fallo de red no es una sesión cerrada.
    if (authError && isAuthRetryableFetchError(authError)) throw authError;

    if (!user) {
      router.push("/");
      return;
    }

    setUserId(user.id);

    const perfilPromise = supabase
      .from("perfiles")
      .select("display_name, avatar_url, fecha_inicio, suscripcion_activa")
      .eq("user_id", user.id)
      .single();

    // Misma fecha (UTC) con la que NuevoRegistro guarda cada registro.
    const registroHoyPromise = supabase
      .from("registros")
      .select("id")
      .eq("user_id", user.id)
      .eq("fecha", localDate())
      .limit(1);

    const [{ data: perfilData, error: perfilError }, { data: registroHoy }] = await Promise.all([
      perfilPromise,
      registroHoyPromise,
    ]);

    // Sin esto, un fallo de carga se mostraría como "configura tu ciclo".
    if (perfilError && perfilError.code !== NO_ROWS) throw perfilError;

    setRegisteredToday(Boolean(registroHoy?.length));
    setUserName(perfilData?.display_name || "");
    setPerfil(perfilData ?? null);
    const { preferences: experience } = await loadExperience(supabase, user.id, perfilData?.fecha_inicio ?? null);
    setPreferences(experience);
    const current = experienceAt(experience);
    const cycleDay = current.activeDay;
    setDay(cycleDay);
    setJourneyStart(current.journeyStart);
    if (!cycleDay) { setEstadoCiclo(null); setLoading(false); return; }
    const { data: arquetipoDia, error: arquetipoError } = await supabase
      .from("mujer_chakana")
      .select("*")
      .eq("dia_ciclo", cycleDay)
      .single();

    if (arquetipoError && arquetipoError.code !== NO_ROWS) throw arquetipoError;

    setEstadoCiclo(arquetipoDia || null);
    setLoading(false);
    } catch { setLoadError(true); setLoading(false); }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // La consulta de la biblioteca solo hace falta al abrir estos paneles.
  const needsResources = active === "ciclo" || active === "recursos";
  useEffect(() => {
    if (!needsResources || recursosData !== null || recursosError) return;
    let cancelled = false;
    supabase.from("recursos").select("*").eq("activo", true).then(({ data, error }) => {
      if (cancelled) return;
      if (error) setRecursosError(true);
      else setRecursosData(data || []);
    }, () => { if (!cancelled) setRecursosError(true); });
    return () => { cancelled = true; };
  }, [needsResources, recursosData, recursosError]);

  const isSubscriber = Boolean(perfil?.suscripcion_activa);
  const currentExperience = experienceAt(preferences);
  const cicloActual = currentExperience.journey?.round ?? 1;
  const renderContent = (panel: DashboardPanel) => {
    switch (panel) {
      case "ciclo":
        return estadoCiclo && day ? (
          <div className={styles.cycleContent}>
              <CicloResumen
                immersive
                day={day}
                userName={userName ?? undefined}
                arquetipoDia={estadoCiclo}
                isSubscriber={isSubscriber}
                realm={currentExperience.recommendedRealm}
                reason={currentExperience.body.realm ? "Según la energía corporal que has declarado hoy" : "Una invitación desde la Luna exterior"}
                journeyDay={currentExperience.journey?.day}
                resources={(recursosData ?? []).filter(resource => {
                  const tiers = Array.isArray(resource.tipo_suscripcion) ? resource.tipo_suscripcion : [resource.tipo_suscripcion];
                  return tiers.includes("gratuito") || (isSubscriber && tiers.some(tier => tier === "mensual" || tier === "anual"));
                })}
                round={cicloActual}
              />
          </div>
        ) : day ? (
          <GlassCard className="text-center" role="status">
            <Sparkles className="mx-auto h-10 w-10 text-blush" />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              La presencia del día {day} no está disponible ahora
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink/75">
              Tu conteo está guardado. Puede ser un problema de conexión o que esa presencia aún no esté publicada.
            </p>
            <button type="button" className={`${styles.primaryAction} mt-6`} onClick={() => void loadData()}>
              Volver a intentar
            </button>
          </GlassCard>
        ) : (
          <GlassCard className="text-center">
            <Sparkles className="mx-auto h-10 w-10 text-blush" />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              Configura tu experiencia
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink/75">
              Puedes acompañarte con la Luna, tu ciclo corporal o ambos. No necesitas una fecha menstrual.
            </p>
            <PrimaryAction href="/setup" className="mt-6">
              Ir a configuración
            </PrimaryAction>
          </GlassCard>
        );
      case "moonboard":
        return <Moonboard startDate={journeyStart} today={currentExperience.today} immersive motionPaused={still} />;
      case "arquetipos":
        return (
          <div className={styles.archetypeContent}>
          <WeeklyArchetypes day={day} />
          </div>
        );
      case "recursos":
        return (
          <GlassCard className={`${styles.resourcesContent} overflow-hidden p-5 sm:p-8`}>
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="app-kicker">Recursos</p>
                <h2 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
                  Biblioteca Ginergética
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/75">
                  Rituales, audios y guías para acompañar el momento del ciclo
                  que estás transitando.
                </p>
              </div>
              <Link
                href="/recursos"
                className="app-focus-ring inline-flex min-h-11 shrink-0 items-center whitespace-nowrap justify-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink transition hover:bg-white/10"
              >
                Ver todos
              </Link>
            </div>
            {recursosError ? (
              <div role="alert" className="rounded-2xl border border-white/15 p-5 text-sm text-ink/85">
                <p>No pudimos cargar la biblioteca. Tus favoritos y accesos no han cambiado.</p>
                <button type="button" className={`${styles.secondaryAction} mt-4`} onClick={() => setRecursosError(false)}>Reintentar</button>
              </div>
            ) : recursosData === null ? pending() : <RecursosList recursos={recursosData} isSubscriber={isSubscriber} />}
          </GlassCard>
        );
      default:
        return null;
    }
  };
  if (loading || loadError) return (
    <main className={styles.loadingState} role={loadError ? "alert" : "status"}>
      <Moon size={32} aria-hidden="true" />
      {loadError ? <><p>No pudimos abrir tu espacio.</p><button type="button" onClick={() => void loadData()} className={styles.primaryAction}>Volver a intentar</button></> : loadingMessage}
    </main>
  );

  const now = new Date();
  const moon = getLunarImageForDate(now);
  const date = now.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: preferences.zona_horaria });
  const firstName = userName?.trim().split(/\s+/)[0] || "Exploradora";
  const portrait = estadoCiclo?.imagen_url || (day && estadoCiclo ? `/arquetipos/${day}.png` : "/mujer-elementos.webp");
  const accent = accents[normalizeElement(estadoCiclo?.elemento)] || "#f7b5c8";

  const quiet = still || sheet.open || expanded;
  return <main className={styles.page} id="journey-inicio" data-ambient={quiet ? "paused" : "active"}>
    <div className={styles.lunarSky} aria-hidden="true">
      <div className={styles.moon}>
        <Image src={moon.src} alt="" fill sizes="(max-width: 760px) 100vw, (max-width: 1440px) 60vw, 840px" priority />
        <span className={styles.orbit} />
      </div>
    </div>
    <div className={styles.atmosphere} aria-hidden="true">
      {!ambient.systemReduced && <JourneyScene scene={0} color={accent} paused={quiet} progress={scrollYProgress} />}
    </div>
    <header className={styles.chrome}>
      <BrandLogo href="/dashboard" />
      <QuickNav currentDay={day ?? undefined} userName={userName || ""} />
      <AmbientControl motion={ambient} />
      <AuthButton className={styles.auth} />
    </header>
    <div className={styles.center}>
      <div className={styles.welcome}>
        <p className={styles.date}>
          <strong>{moon.name}</strong>
          {date}
        </p>
        <h1>Vuelve a ti, <em>{firstName}.</em></h1>
      </div>
      <div className={styles.feature}>
        <Link className={styles.portrait}
          href={estadoCiclo && day ? `/ciclo?dia=${day}` : day ? "/ciclo" : "/setup"}
          aria-label={estadoCiclo && day ? "Abre tu constelación · " + estadoCiclo.arquetipo : undefined}>
          <Image src={portrait} priority fill sizes="(max-width: 760px) 140px, 400px" alt="" />
          <span className={styles.aura} aria-hidden="true"><Fireflies /></span>
          <span className={styles.caption}>
            {day && <small>Día {day} de {SYMBOLIC_DAYS}</small>}
            <span>{estadoCiclo?.arquetipo || (day ? "Mi ciclo" : "Configurar mi ciclo")} <ArrowRight size={19} aria-hidden="true" /></span>
          </span>
        </Link>
        <button className={styles.toggle} type="button" aria-expanded={expanded} aria-controls="recorrido"
          onClick={() => { setExpanded(!expanded); setActive(null); }}>
          <Image src="/simbolos/umbral-sm.webp" alt="" width={30} height={30} unoptimized />
          {expanded ? "Cerrar recorrido" : "Explorar mi espacio"}
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.explore} ref={exploreRef} hidden={!expanded} id="recorrido">
        {expanded && <>
          <p className="mt-5 text-center text-sm text-ink/80">La Luna y tu arquetipo son referencias simbólicas. Tú eliges lo que necesitas hoy.</p>
          <ExperienceSummary preferences={preferences} />
          <div className={styles.tools} role="group" aria-label="Explorar tu recorrido">
            {panels.map(({ id, label, symbol }) =>
              <button key={id} type="button" aria-expanded={active === id}
                onClick={() => setActive(active === id ? null : id)}>
                <Image src={`/simbolos/${symbol}-sm.webp`} alt="" width={88} height={88} unoptimized />
                {label}
              </button>)}
            <Link href="/manual">
              <Image src="/simbolos/umbral-sm.webp" alt="" width={88} height={88} unoptimized />
              Abrir guía
            </Link>
          </div>
          {active && <section key={active} ref={panelRef} className={styles.panel} id={"journey-" + active}
            tabIndex={-1} aria-label={panels.find(panel => panel.id === active)?.label}>
            {renderContent(active)}
          </section>}
        </>}
      </div>
      <div className={styles.today}>
        {userId && <DailyMoment userId={userId} timeZone={preferences.zona_horaria} />}
        <div className={styles.shortcuts}>
          <button type="button" onClick={openSheet} id="journey-registro">
            {registeredToday ? <CheckCircle2 size={18} aria-hidden="true" /> : <PenLine size={18} aria-hidden="true" />}
            {registeredToday ? "Volver a mi Diario" : "Registrar cómo estoy"}
          </button>
          <Link href="/moonboard"><CalendarDays size={18} aria-hidden="true" />Moonboard</Link>
        </div>
      </div>
    </div>
   {sheet.mounted&&userId&&<RegistroSheet key={sheet.key} open={sheet.open} accent={accent} onClose={closeSheet} onSaved={()=>{setRegisteredToday(true);setSheet(current=>({...current,saved:true}));}} userId={userId} nombre={userName||"Exploradora"} dia_ciclo={day} ciclo_actual={cicloActual} arquetipo={estadoCiclo?.arquetipo ?? "Tu propio ritmo"} arquetipoDia={day && estadoCiclo ? estadoCiclo.arquetipo : null} preferences={preferences}/>}
    <ToastContainer />
  </main>;
}
