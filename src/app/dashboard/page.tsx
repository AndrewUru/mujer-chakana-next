"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowDown, ArrowRight, BookOpen, CalendarDays, CheckCircle2, Flower2, Leaf, Moon, PenLine, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import JourneyLink from "@/components/JourneyLink";
import Moonboard from "@/components/Moonboard";
import RecursosList from "@/components/RecursosList";
import CicloResumen from "@/components/CicloResumen";
import RegistroSheet from "@/components/RegistroSheet";
import QuickNav from "@/components/QuickNav";
import { useToast } from "@/components/Toast";
import WeeklyArchetypes from "@/components/WeeklyArchetypes";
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
import { DURATION, enter } from "@/lib/motion";

// PostgREST: .single() sin filas. Es un estado válido, no un error de carga.
const NO_ROWS = "PGRST116";
const DashboardJourneyScene = dynamic(() => import("@/components/DashboardJourneyScene"), { ssr: false });
interface Perfil { display_name: string; avatar_url: string | null; fecha_inicio: string | null; suscripcion_activa?: boolean; }
type DashboardPanel = "ciclo" | "moonboard" | "registro" | "arquetipos" | "recursos";
type SceneId = "inicio" | DashboardPanel;
// Emblemas propios de cada capítulo (public/simbolos). Sin emblema, el nodo usa su icono de Lucide.
const SCENE_EMBLEMS: Partial<Record<SceneId, string>> = { inicio: "umbral", ciclo: "ciclo", moonboard: "moonboard", registro: "diario", arquetipos: "arquetipos", recursos: "biblioteca" };
interface DashboardPanelItem { id: DashboardPanel; label: string; description: string; Icon: LucideIcon; disabled?: boolean; }
const ELEMENT_SCENES: Record<string, { image: string; accent: string; label: string }> = {
 agua: {image:"/agua-ui.webp",accent:"#88e6ef",label:"Agua"}, fuego:{image:"/fuego-ui.webp",accent:"#ffc37a",label:"Fuego"}, tierra:{image:"/tierra-ui.webp",accent:"#e6c07a",label:"Tierra"}, aire:{image:"/cielo-ui.webp",accent:"#ffe0b0",label:"Aire"}, cielo:{image:"/cielo-ui.webp",accent:"#ffe0b0",label:"Cielo"}
};
const CHAPTERS: Record<DashboardPanel, { title: string; line: string; note: string }> = {
 ciclo: {title:"Habita",line:"tu reino.",note:"Cada etapa tiene algo que contarte. Acércate a la energía que te acompaña hoy."},
 moonboard:{title:"Tu ciclo lunar",line:"por los cuatro reinos.",note:"Recorre los días que has vivido. Cada uno guarda una forma distinta de ti."},
 registro:{title:"Habita tu presencia.",line:"Exprésate aquí.",note:"Este es tu espacio privado para reconocer lo que sientes, sin juzgarte."},
 arquetipos:{title:"Las presencias",line:"de esta semana.",note:"Explora las presencias arquetípicas y reconoce las enseñanzas que resuenan contigo."},
 recursos:{title:"¿Qué más puedo",line:"hacer hoy?",note:"Audios, rituales, enseñanzas y prácticas Maikú para continuar a tu ritmo."}
};
const normalizeElement=(value?:string|null)=>(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();


export default function DashboardPage() {
 const router=useRouter();
 const reduceMotion=useReducedMotion();
 const still=Boolean(reduceMotion);
 const rootRef=useRef<HTMLDivElement>(null);
 const {scrollYProgress}=useScroll();
 const smoothProgress=useSpring(scrollYProgress,{stiffness:100,damping:30});
 const {ToastContainer}=useToast();
 const [activeScene,setActiveScene]=useState<SceneId>("inicio");
 const [userName,setUserName]=useState<string|null>(null);
 const [fechaActual]=useState(()=>new Date().toLocaleDateString("es-ES",{weekday:"long",day:"2-digit",month:"long"}));
 // Null cuando faltan datos: nunca se muestra un día 1 ficticio.
 const [day,setDay]=useState<number|null>(null);
 const [preferences,setPreferences]=useState<ExperiencePreferences>(defaultPreferences());
 const [estadoCiclo,setEstadoCiclo]=useState<EstadoCiclo|null>(null);
 const [recursosData,setRecursosData]=useState<Recurso[]>([]);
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
 function goToScene(id:SceneId) {
   const target=document.getElementById('journey-'+id);
   target?.scrollIntoView({behavior:still?"instant":"smooth",block:"start"});
   target?.focus({preventScroll:true});
 }
 useEffect(()=>{
   if(loading)return;
   const observer=new IntersectionObserver(entries=>{
     for(const entry of entries)if(entry.isIntersecting)setActiveScene((entry.target as HTMLElement).dataset.sceneId as SceneId);
   },{rootMargin:"-25% 0px -55% 0px",threshold:0});
   rootRef.current?.querySelectorAll('[data-scene-id]').forEach(el=>observer.observe(el));
   const hashTarget = document.getElementById(window.location.hash.slice(1));
   const frame = requestAnimationFrame(() => {
     if (hashTarget && rootRef.current?.contains(hashTarget) && hashTarget.dataset.sceneId) {
       hashTarget.scrollIntoView({ behavior: "instant", block: "start" });
       hashTarget.focus({ preventScroll: true });
     }
   });
   return ()=> { observer.disconnect(); cancelAnimationFrame(frame); };
 },[loading]);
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

    const recursosPromise = supabase
      .from("recursos")
      .select("*")
      .eq("activo", true);

    // Misma fecha (UTC) con la que NuevoRegistro guarda cada registro.
    const registroHoyPromise = supabase
      .from("registros")
      .select("id")
      .eq("user_id", user.id)
      .eq("fecha", localDate())
      .limit(1);

    const [{ data: perfilData, error: perfilError }, { data: recursos, error: recursosLoadError }, { data: registroHoy }] = await Promise.all([
      perfilPromise,
      recursosPromise,
      registroHoyPromise,
    ]);

    // Sin esto, un fallo de carga se mostraría como "configura tu ciclo".
    if (perfilError && perfilError.code !== NO_ROWS) throw perfilError;

    setRegisteredToday(Boolean(registroHoy?.length));
    setUserName(perfilData?.display_name || "");
    setPerfil(perfilData ?? null);
    setRecursosData(recursos || []);
    // Sin recursos se puede seguir: se avisa en su capítulo con opción de reintentar.
    setRecursosError(Boolean(recursosLoadError));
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

  const reloadRecursos = async () => {
    setRecursosError(false);
    const { data, error } = await supabase.from("recursos").select("*").eq("activo", true);
    if (error) { setRecursosError(true); return; }
    setRecursosData(data || []);
  };

  const isSubscriber = Boolean(perfil?.suscripcion_activa);
  const currentExperience = experienceAt(preferences);
  const cicloActual = currentExperience.journey?.round ?? 1;
  const descripcionCorta = estadoCiclo?.descripcion
    ? `${estadoCiclo.descripcion.split(".")[0]}.`
    : "Registra tus sensaciones para activar una lectura más personal.";

  const dashboardPanels: DashboardPanelItem[] = useMemo(
    () => [
      {
        id: "ciclo",
        label: "Mi Ciclo",
        description: estadoCiclo
          ? `${estadoCiclo.arquetipo} · ${estadoCiclo.elemento}`
          : "Configura tu experiencia",
        Icon: Moon,
      },
      {
        id: "moonboard",
        label: "Mi Moonboard",
        description: "Mapa visual de 28 días",
        Icon: CalendarDays,
      },
      {
        id: "registro",
        label: "Mi Diario",
        description: "Anota cómo estás hoy",
        Icon: PenLine,
        disabled: !userId,
      },
      {
        id: "arquetipos",
        label: "Arquetipos",
        description: isSubscriber ? "Biblioteca activa" : "Vista y desbloqueo",
        Icon: Flower2,
      },
      {
        id: "recursos",
        label: "Recursos",
        description: recursosError ? "No disponibles ahora" : `${recursosData.length} disponibles`,
        Icon: BookOpen,
      },
    ],
    [estadoCiclo, isSubscriber, recursosData.length, recursosError, userId]
  );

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
                resources={recursosData.filter(resource => {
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
      case "registro":
        return userId ? (
          <div className={styles.registroInvite}>
            <div>
              <p className={styles.inviteStatus}>
                {registeredToday ? <><CheckCircle2 size={15} aria-hidden="true"/> Hoy ya dejaste tu huella</> : <>{day ? `Día ${String(day).padStart(2, "0")} · ` : ""}Aún sin registrar hoy</>}
              </p>
              <h3>Reconocer, expresar y registrar.</h3>
              <p>Registra tus emociones y tu energía. Si lo deseas, el asistente virtual Samari te ofrece una reflexión. Puedes volver cuando quieras.</p>
            </div>
            <div className={styles.inviteActions}>
              <button type="button" className={styles.primaryAction} onClick={openSheet}>
                <PenLine size={16}/> {registeredToday ? "Añadir otra huella" : "Escribir en mi Diario"}
              </button>
              <Link className={styles.secondaryAction} href="/registros">Ver mis registros <ArrowRight size={16}/></Link>
            </div>
          </div>
        ) : (
          <GlassCard className="text-center">
            <PenLine className="mx-auto h-10 w-10 text-blush" />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              Tu registro se activa con el ciclo
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink/75">
              Configura tu experiencia para registrar emociones y recibir
              reflexiones diarias.
            </p>
          </GlassCard>
        );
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
                <button type="button" className={`${styles.secondaryAction} mt-4`} onClick={() => void reloadRecursos()}>Reintentar</button>
              </div>
            ) : <RecursosList recursos={recursosData} isSubscriber={isSubscriber} />}
          </GlassCard>
        );
      default:
        return null;
    }
  };
 const elementScene=ELEMENT_SCENES[normalizeElement(estadoCiclo?.elemento)]||{image:"/mujer-elementos.webp",accent:"#f7b5c8",label:"Tu ciclo"};
 const heroImage=estadoCiclo?.imagen_url||elementScene.image;
 const firstName=userName?.trim().split(/\s+/)[0]||"Exploradora";
 const scenes: Record<SceneId,{image:string;accent:string;tint:string}>={
   inicio:{image:heroImage,accent:"#f7b5c8",tint:"linear-gradient(95deg,rgba(24,5,18,.96),rgba(47,11,33,.66) 55%,rgba(20,5,16,.32))"},
   ciclo:{...elementScene,tint:"linear-gradient(105deg,rgba(24,18,10,.93),rgba(53,37,15,.72),rgba(21,16,8,.84))"},
   moonboard:{image:"/cielo-ui.webp",accent:"#ddd2fa",tint:"linear-gradient(105deg,rgba(19,16,39,.96),rgba(40,34,72,.77),rgba(19,14,36,.9))"},
   registro:{image:"/agua-ui.webp",accent:"#88e6ef",tint:"linear-gradient(105deg,rgba(3,26,38,.96),rgba(4,61,76,.8),rgba(2,26,38,.9))"},
   arquetipos:{image:"/fuego-ui.webp",accent:"#ffc37a",tint:"linear-gradient(105deg,rgba(34,7,4,.96),rgba(101,25,7,.78),rgba(47,8,3,.87))"},
   recursos:{image:"/tierra-ui.webp",accent:"#e6c07a",tint:"linear-gradient(105deg,rgba(25,17,8,.95),rgba(73,43,15,.8),rgba(25,15,5,.87))"}
 };
 const scene=scenes[activeScene];
 const navigation=[{id:"inicio" as SceneId,label:"Tu umbral",Icon:Sparkles},...dashboardPanels];
 const sceneIndex=navigation.findIndex(item=>item.id===activeScene);
 // El esqueleto reproduce la composición del umbral para que la llegada no salte.
 if(loading)return <div className={styles.skeleton} role="status" aria-live="polite">
   <span className="sr-only">{loadingMessage}</span>
   <div className={styles.skeletonChrome} aria-hidden="true"><i/><i/></div>
   <div className={styles.skeletonHero} aria-hidden="true">
     <div className={styles.skeletonCopy}><i className={styles.skEyebrow}/><i className={styles.skTitle}/><i className={styles.skTitleShort}/><i className={styles.skLine}/><i className={styles.skLineShort}/><div><i className={styles.skButton}/><i className={styles.skButton}/></div></div>
     <div className={styles.skeletonPortal}><Moon/></div>
   </div>
 </div>;
 if(loadError)return <div className={styles.loadingState} role="alert"><p>No pudimos abrir tu espacio.</p><button type="button" onClick={()=>void loadData()} className={styles.primaryAction}>Volver a intentar</button></div>;
 return <div ref={rootRef} className={styles.journey} data-motion={still?"paused":"active"} data-active-scene={activeScene} style={{"--scene-accent":scene.accent} as CSSProperties}>
   <div className={styles.stage} aria-hidden="true"><AnimatePresence initial={false}><motion.div key={scene.image+scene.tint} className={styles.stageScene} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={enter(still?0:DURATION.slow)}><Image src={scene.image} alt="" fill sizes="100vw" priority={activeScene==="inicio"} style={{objectPosition:activeScene==="inicio"?"center 28%":"center"}}/><div className={styles.stageTint} style={{background:scene.tint}}/></motion.div></AnimatePresence><div className={styles.vignette}/><div className={styles.grain}/><div className={styles.sigil}/>{!reduceMotion && <DashboardJourneyScene scene={sceneIndex} color={scene.accent} paused={still || activeScene === "moonboard"} progress={scrollYProgress}/>}<div className={styles.motes}>{Array.from({length:8},(_,i)=><i key={i} style={{"--i":i} as CSSProperties}/>)}</div></div>
   <motion.div className={styles.progress} style={{scaleX:still?scrollYProgress:smoothProgress}}/>
   <header className={styles.chrome}><BrandLogo href="/dashboard" className={styles.brand}/><div className={styles.chromeMeta}><AuthButton accent={scene.accent}/></div></header>
   <nav className={styles.sceneNav} aria-label="Capítulos de tu experiencia" style={{"--nav-progress":sceneIndex/(navigation.length-1)} as CSSProperties}>{navigation.map(({id,label,Icon},index)=><button key={id} onClick={()=>goToScene(id)} aria-current={activeScene===id?"step":undefined} aria-label={label} style={{"--i":index} as CSSProperties}><span className={styles.navLabel}>{label}</span><span className={styles.navDot} data-emblem={SCENE_EMBLEMS[id]?"":undefined}>{SCENE_EMBLEMS[id]?<span className={styles.navEmblem} style={{"--emblem":`url(/simbolos/${SCENE_EMBLEMS[id]}-sm.webp)`} as CSSProperties}/>:<Icon size={17} strokeWidth={1.6} aria-hidden="true"/>}</span><small>0{index}</small></button>)}</nav>
   <div className={styles.sceneCounter} aria-hidden="true"><strong>0{sceneIndex}</strong><span>/ 05</span><i/>{navigation[sceneIndex].label}</div>
   <section id="journey-inicio" data-scene-id="inicio" className={`${styles.intro} ${styles.dailyIntro}`} tabIndex={-1} aria-labelledby="journey-title">
     <motion.div className={styles.introCopy} initial={still?false:{opacity:0,y:35}} animate={{opacity:1,y:0}} transition={enter(DURATION.reveal)}>
       <p className={styles.eyebrow}>{fechaActual} · TU UMBRAL</p>
       <h1 id="journey-title">Vuelve a ti,<br/><em>{firstName}.</em></h1>
       <p className={styles.introDescription}>{estadoCiclo?<>Hoy te acompaña <strong>{estadoCiclo.arquetipo}</strong>.<br/>{descripcionCorta}</>:"Un pequeño momento para escucharte, tal como estás hoy."}</p>
       <p className={styles.symbolicNote}>La Luna y tu arquetipo son una invitación simbólica. Tú eliges lo que necesitas hoy.</p>
     </motion.div>
     {userId && <div className={styles.dailyMoment}><DailyMoment userId={userId} timeZone={preferences.zona_horaria} /></div>}
     <div className={styles.dailyContext}>
       <div className={styles.introActions}>{userId?<button className={styles.secondaryAction} onClick={openSheet}>{registeredToday?<CheckCircle2 size={16}/>:<PenLine size={16}/>} {registeredToday?"Volver a mi Diario":"Registrar cómo estoy"} <ArrowRight size={16}/></button>:<Link className={styles.primaryAction} href="/setup">Configurar mi experiencia <ArrowRight size={16}/></Link>}<JourneyLink className={styles.secondaryAction} href="/moonboard" label="Moonboard">Explorar mi Moonboard <ArrowRight size={16}/></JourneyLink></div>
       <details className={styles.dailyDetails}><summary>Mi Luna y mi recorrido de hoy</summary><ExperienceSummary preferences={preferences}/>{estadoCiclo&&day&&<Link className={styles.secondaryAction} href={`/ciclo?dia=${day}`} aria-label={"Abre tu constelación · "+estadoCiclo.arquetipo}>Presencia {day} de {SYMBOLIC_DAYS} · {estadoCiclo.arquetipo} <ArrowRight size={13}/></Link>}</details>
     </div>
     <div className={styles.introFooter}><span><Leaf size={14}/>{estadoCiclo?.elemento||"Tu propio ritmo"}{currentExperience.journey?" · Vuelta "+cicloActual:""}</span><button onClick={()=>goToScene("ciclo")}>Desliza y entra en tu recorrido <ArrowDown size={16}/></button><small>01 — 05 · A TU RITMO</small></div>
   </section>
   {dashboardPanels.map(({id,label},index)=><section key={id} id={"journey-"+id} data-scene-id={id} className={styles.chapter} tabIndex={-1} aria-labelledby={"chapter-title-"+id}>
     <motion.header className={styles.chapterHeading} initial={still?false:{opacity:0,y:40}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.3}} transition={enter(DURATION.reveal)}><p className={styles.eyebrow}>0{index+1} / {label}</p><h2 id={"chapter-title-"+id}>{CHAPTERS[id].title}<br/><em>{CHAPTERS[id].line}</em></h2><p className={styles.chapterNote}>{CHAPTERS[id].note}</p></motion.header>
     <motion.div className={styles.chapterContent} initial={still?false:{opacity:0,y:30}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.08}} transition={{...enter(DURATION.reveal),delay:.1}}>{renderContent(id)}</motion.div>
     <div className={styles.chapterFooter}><Link href="/manual"><BookOpen size={14}/> Abrir guía</Link>{index<dashboardPanels.length-1?<button onClick={()=>goToScene(dashboardPanels[index+1].id)}>Siguiente · {dashboardPanels[index+1].label}<ArrowDown size={15}/></button>:<button onClick={()=>goToScene("inicio")}>Volver a mi umbral <ArrowRight size={15}/></button>}</div>
   </section>)}
   {sheet.mounted&&userId&&<RegistroSheet key={sheet.key} open={sheet.open} accent={elementScene.accent} onClose={closeSheet} onSaved={()=>{setRegisteredToday(true);setSheet(current=>({...current,saved:true}));}} userId={userId} nombre={userName||"Exploradora"} dia_ciclo={day} ciclo_actual={cicloActual} arquetipo={estadoCiclo?.arquetipo ?? "Tu propio ritmo"} arquetipoDia={day && estadoCiclo ? estadoCiclo.arquetipo : null} preferences={preferences}/>}
   <QuickNav currentDay={day ?? undefined} userName={userName||""}/><ToastContainer/>
 </div>;
}

