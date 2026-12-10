export const MOODS = [
  { id: "low", label: "Con poca energía", description: "hoy tienes poca energía" },
  { id: "restless", label: "Inquieta", description: "hoy te sientes inquieta" },
  { id: "sensitive", label: "Sensible", description: "hoy te sientes sensible" },
  { id: "calm", label: "Tranquila", description: "hoy te sientes tranquila" },
  { id: "energized", label: "Con energía", description: "hoy tienes energía disponible" },
] as const;
export const NEEDS = [
  { id: "pause", label: "Bajar el ritmo", description: "quieres bajar el ritmo" },
  { id: "express", label: "Expresarme", description: "necesitas expresarte" },
  { id: "clarity", label: "Ordenar mis ideas", description: "quieres ordenar tus ideas" },
  { id: "connect", label: "Conectar conmigo", description: "buscas un momento de conexión contigo" },
] as const;
export type Mood = typeof MOODS[number]["id"];
export type Need = typeof NEEDS[number]["id"];
export interface Moment {
  id: string;
  kind: "practice" | "writing";
  title: string;
  seconds: number;
  invitation: string;
  steps: readonly [string, string, string];
  prompt?: string;
}

// Editorial practices work without a subscription, AI, or an available media file.
// The user's stated need always chooses the family; mood only changes its order.
const MOMENTS: Record<Need, readonly [Moment, Moment]> = {
  pause: [
    { id: "quiet-pause", kind: "practice", title: "Una pausa para ti", seconds: 120,
      invitation: "Dos minutos para aflojar el ritmo, sin tener que resolver nada.",
      steps: ["Busca una postura cómoda. Siente los puntos donde tu cuerpo se apoya.", "Deja que tu respiración siga su ritmo natural. Puedes mirar un punto tranquilo a tu alrededor.", "Observa cómo estás ahora. Elige algo pequeño que puedas hacer con más calma al volver."] },
    { id: "set-aside", kind: "writing", title: "Lo que puede esperar", seconds: 60,
      invitation: "Haz espacio con unas pocas palabras. No necesitas escribirlo todo.",
      prompt: "¿Qué puedo dejar para después y qué necesito cuidar ahora?",
      steps: ["Lee la pregunta sin buscar una respuesta perfecta.", "Escribe una frase, una palabra o simplemente piénsala.", "Vuelve a tus palabras y elige qué quieres dejar en pausa."] },
  ],
  express: [
    { id: "give-words", kind: "writing", title: "Darle palabras a lo que siento", seconds: 120,
      invitation: "Un espacio para expresarte tal como estás, sin corregirte.",
      prompt: "Si hoy pudiera decir lo que necesito sin explicarme, diría…",
      steps: ["Date un instante para reconocer lo que está presente.", "Completa la frase a tu manera. Puedes escribir muy poco.", "Relee con amabilidad. No tienes que encontrar una solución ahora."] },
    { id: "small-gesture", kind: "practice", title: "Un gesto que me exprese", seconds: 60,
      invitation: "Deja que un gesto pequeño ponga forma a lo que sientes.",
      steps: ["Elige una palabra para este momento. También puedes dejarla sin nombrar.", "Si te resulta cómodo, expresa esa palabra con las manos o con un pequeño movimiento. Puedes imaginarlo.", "Vuelve a una posición cómoda. Observa si hay algo que quieras reconocer de este momento."] },
  ],
  clarity: [
    { id: "one-thing", kind: "writing", title: "Una cosa a la vez", seconds: 180,
      invitation: "Separa lo que ocupa tu mente de lo que quieres atender hoy.",
      prompt: "¿Qué ocupa mi mente? De todo ello, ¿qué pequeña cosa quiero atender hoy?",
      steps: ["Nombra lo que ocupa tu mente, con palabras sueltas si te ayuda.", "Elige una sola cosa que esté a tu alcance hoy.", "Escribe el primer paso más pequeño que podrías dar. Lo demás puede esperar."] },
    { id: "look-around", kind: "practice", title: "Volver a lo cercano", seconds: 60,
      invitation: "Una pausa antes de decidir tu siguiente paso.",
      steps: ["Mira a tu alrededor y detente en un objeto cotidiano.", "Observa su forma, su color y algún detalle que no habías notado.", "Vuelve a lo que estabas haciendo y elige una sola acción para continuar."] },
  ],
  connect: [
    { id: "listen-now", kind: "practice", title: "Escuchar este momento", seconds: 120,
      invitation: "Acércate a lo que necesitas, sin exigirte sentir de una manera concreta.",
      steps: ["Acomódate como prefieras. Nota el contacto con la silla o el suelo.", "Pregúntate: ¿qué me resultaría amable ahora? Puedes no tener una respuesta.", "Elige un gesto sencillo para acompañarte: beber agua, cambiar de postura o darte un poco de espacio."] },
    { id: "make-room", kind: "writing", title: "Hacerme un lugar", seconds: 60,
      invitation: "Una pregunta breve para volver a escucharte.",
      prompt: "¿Qué necesito hoy que todavía no me he permitido pedir?",
      steps: ["Deja que la pregunta repose un instante.", "Escribe o piensa la primera respuesta que aparezca, sin juzgarla.", "Piensa en una forma pequeña y posible de hacerle espacio hoy."] },
  ],
};

export function recommendMoments(mood: Mood, need: Need): readonly Moment[] {
  const choices = MOMENTS[need];
  // On lower-energy or restless days offer the shorter clarity exercise first.
  // For expression, an energized person may prefer a gesture before writing.
  const reverse = (need === "clarity" && (mood === "low" || mood === "restless"))
    || (need === "express" && mood === "energized");
  return reverse ? [choices[1], choices[0]] : choices;
}

export function momentReason(mood: Mood, need: Need): string {
  const feeling = MOODS.find(item => item.id === mood)!.description;
  return `Has indicado que ${feeling} y ${NEEDS.find(item => item.id === need)!.description}.`;
}

export function isMomentId(value: unknown): value is string {
  return typeof value === "string" && Object.values(MOMENTS).some(items => items.some(item => item.id === value));
}
