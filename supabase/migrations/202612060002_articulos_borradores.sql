-- Primeros borradores de /aprende. Entran como 'borrador': no son públicos hasta
-- que la autora los revisa y los aprueba desde /admin/aprende.
-- Idempotente: si ya existe un artículo con la misma dirección, no se toca.
begin;

insert into public.articulos (slug, titulo, descripcion, categoria, busqueda, estado, notas, cuerpo) values
(
  'fases-del-ciclo-menstrual',
  'Fases del ciclo menstrual: qué pasa en cada una',
  'Las fases del ciclo menstrual explicadas: qué ocurre en tu cuerpo durante la menstruación, la fase folicular, la ovulación y la fase lútea.',
  'Ciclo menstrual',
  'fases del ciclo menstrual',
  'borrador',
  $n$Borrador redactado con ayuda de IA: necesita revisión completa de la autora.
- Rangos usados (criterios FIGO): ciclo de 24 a 38 días; sangrado de hasta 8 días; fase lútea de 10 a 16 días; óvulo viable 12-24 h.
- Confirmar que la lectura de las cuatro estaciones (menstruación = invierno, folicular = primavera, ovulación = verano, lútea = otoño) y su relación con los reinos de Maikú encaja con lo que enseñas.
- Añadir, si quieres, tu experiencia personal o la de tus círculos: Google valora la experiencia propia.$n$,
  $md$Las **fases del ciclo menstrual** son cuatro: menstruación, fase folicular, ovulación y fase lútea. Cada una tiene un equilibrio hormonal distinto y, para muchas mujeres, también una forma distinta de sentirse. Conocerlas te ayuda a entender tu cuerpo y a organizar tu día a día con más amabilidad hacia ti.

## Cuánto dura un ciclo menstrual

El ciclo empieza el primer día de sangrado y termina el día antes de la siguiente regla. Se suele hablar de 28 días, pero es solo una media: en personas adultas se considera habitual un ciclo de **entre 24 y 38 días**, y es normal que varíe unos días de un mes a otro. En la adolescencia y en los años previos a la menopausia, los ciclos suelen ser más irregulares.

## 1. Menstruación

Si no ha habido embarazo, los niveles de estrógenos y progesterona bajan y el endometrio, la capa que recubre el interior del útero, se desprende. Ese desprendimiento es el sangrado menstrual, que suele durar entre 2 y 7 días.

Es frecuente sentir cansancio, dolor en la parte baja del abdomen o ganas de recogerte. Descansar más, abrigarte y bajar el ritmo cuando puedas no es un capricho: es escuchar lo que el cuerpo pide.

## 2. Fase folicular

Empieza a la vez que la menstruación y dura hasta la ovulación. La hormona foliculoestimulante (FSH) hace madurar varios folículos en los ovarios, y uno de ellos acaba siendo el dominante. Los estrógenos suben poco a poco y el endometrio vuelve a engrosarse.

Es la fase que más varía de duración, y por eso explica que unos ciclos sean más largos que otros. Muchas mujeres notan que, al terminar la regla, aumentan la energía, las ganas de empezar cosas y la sociabilidad.

## 3. Ovulación

Un pico de la hormona luteinizante (LH) hace que el folículo dominante libere un óvulo, que puede ser fecundado durante unas 12 a 24 horas. La ovulación no ocurre siempre el día 14: suele producirse unos 14 días **antes** de la siguiente menstruación, de modo que en un ciclo de 35 días sería hacia el día 21.

Algunas señales que pueden acompañarla son un flujo más transparente y elástico, parecido a la clara de huevo, y una ligera subida de la temperatura basal en los días posteriores.

## 4. Fase lútea

Tras la ovulación, el folículo vacío se transforma en el cuerpo lúteo, que produce progesterona para preparar el endometrio. Esta fase es más estable y suele durar entre 10 y 16 días. Si no hay embarazo, el cuerpo lúteo se degrada, las hormonas bajan y comienza un nuevo ciclo.

En los últimos días pueden aparecer síntomas premenstruales: sensibilidad en el pecho, hinchazón, irritabilidad, tristeza o antojos. Si son tan intensos que afectan a tu vida, coméntalo con un profesional: el trastorno disfórico premenstrual existe y tiene tratamiento.

## Las cuatro estaciones del ciclo

Muchas prácticas de autoconocimiento leen el ciclo como un año en miniatura: la menstruación como invierno, la fase folicular como primavera, la ovulación como verano y la fase lútea como otoño. Es una imagen, no una descripción médica, pero a muchas mujeres les sirve para darse permiso: no tienes que rendir igual todos los días del mes.

En Ginergética, esta lectura simbólica se recorre a través de los cuatro reinos de [Maikú](/maiku): Agua, Tierra, Fuego y Aire.

> Tu ciclo no es un problema que resolver, es un ritmo que puedes aprender a escuchar.

## Cómo conocer tus propias fases

Los libros describen un ciclo medio; el tuyo tiene su propio ritmo. La mejor forma de conocerlo es registrarlo durante varios meses:

- Anota el primer día de cada regla y cuánto dura.
- Apunta cómo te sientes: energía, estado de ánimo, sueño, apetito.
- Al cabo de tres ciclos, repasa tus notas: es probable que descubras patrones que se repiten.

Puedes hacerlo en un cuaderno o en tu [espacio de Ginergética](/auth/register), donde registras tu ciclo y tus emociones junto a las fases de la luna. Si te interesa esa relación, lee [qué se sabe de la luna y la menstruación](/aprende/luna-y-menstruacion).

## Cuándo consultar con un profesional

Pide cita con tu médica o ginecóloga si:

- La regla te duele tanto que te impide hacer tu vida normal.
- El sangrado es muy abundante (necesitas cambiar de compresa o tampón cada hora durante varias horas) o dura más de 8 días.
- Tus ciclos son, de forma habitual, más cortos de 24 días o más largos de 38.
- Llevas tres meses sin menstruación y no estás embarazada.
- Sangras entre reglas o después de las relaciones sexuales.

Ten en cuenta también que llevar la cuenta de tu ciclo te ayuda a conocerte, pero **no es un método anticonceptivo fiable** por sí solo.$md$
),
(
  'luna-y-menstruacion',
  'Luna y menstruación: ¿están conectadas?',
  'Luna y menstruación: qué dicen los estudios, de dónde viene la idea de que están sincronizadas y cómo vivir esa conexión de forma simbólica.',
  'Luna',
  'luna y menstruación',
  'borrador',
  $n$Borrador redactado con ayuda de IA: necesita revisión completa de la autora.
- Fuentes a comprobar (y enlazar si quieres): Helfrich-Förster y col., «Women temporarily synchronize their menstrual cycles with the luminance and gravimetric cycles of the Moon», Science Advances, 2021. Análisis de datos de la app Clue (2019, unos 7,5 millones de ciclos) sin relación entre fase lunar y inicio de la regla.
- Confirmar que la descripción de luna blanca y luna roja coincide con la tradición que enseñas.$n$,
  $md$¿Hay relación entre **luna y menstruación**? Es una de las ideas más antiguas sobre el cuerpo femenino. La respuesta corta es que, según los estudios disponibles, la luna no marca el ciclo de la mayoría de las mujeres, aunque alguna investigación ha encontrado coincidencias en determinadas épocas de la vida. Y eso no impide que la luna sea un buen espejo para observarte.

## De dónde viene la idea

La coincidencia de números es llamativa: un ciclo lunar completo, de luna nueva a luna nueva, dura unos 29,5 días, y la duración media del ciclo menstrual ronda los 28 o 29 días. En muchas lenguas, *mes* y *luna* comparten raíz, y numerosas culturas han asociado la luna con la fertilidad, las mareas y los ritmos del cuerpo.

## Qué dicen los estudios

La investigación no da una respuesta definitiva, pero apunta en una dirección:

- Los análisis de grandes volúmenes de datos de aplicaciones de seguimiento del ciclo, con millones de ciclos registrados, no han encontrado relación entre la fase lunar y el día en que empieza la regla.
- Un estudio publicado en 2021 en la revista *Science Advances* siguió durante años los registros de un pequeño grupo de mujeres y observó que, en algunos periodos, sus ciclos se sincronizaban de forma intermitente con la luna. Esa coincidencia era más frecuente en mujeres jóvenes y disminuía con la edad y con la exposición a la luz artificial por la noche.

En resumen: no hay pruebas de que la luna determine cuándo menstrúas y, si existe alguna influencia, es débil, variable y no afecta igual a todas. Es una pregunta abierta, y conviene desconfiar de quien la dé por cerrada en cualquiera de los dos sentidos.

## Luna blanca y luna roja

En los círculos de mujeres se habla a menudo de dos patrones:

- **Ciclo de luna blanca:** menstruar con la luna nueva y ovular con la luna llena. Tradicionalmente se asocia a la fertilidad y al cuidado.
- **Ciclo de luna roja:** menstruar con la luna llena. Se asocia a la creatividad y a la energía dirigida hacia dentro.

Son lecturas simbólicas que vienen de la tradición, no clasificaciones médicas. Tu ciclo no está «bien» o «mal» según la luna con la que coincida, y es normal que vaya desplazándose de una fase lunar a otra con los meses.

## La luna como espejo, no como reloj

Que la luna no mande sobre tu ciclo no le quita valor como herramienta de autoconocimiento. Observar a la vez tu cuerpo y el cielo te invita a hacer pausas, a marcar ritmos y a celebrar los comienzos y los cierres.

Por eso en Ginergética tratamos el ciclo corporal, la luna astronómica y el recorrido simbólico como **ritmos independientes**, cada uno con su propio inicio. Puedes acompañarte solo con la luna, solo con tu ciclo o con los dos.

## Cómo observar tu propia relación con la luna

Si te da curiosidad saber si tu ciclo dialoga con la luna, la única forma de descubrirlo es observarlo:

1. Anota el primer día de cada regla.
2. Apunta en qué fase estaba la luna ese día.
3. Añade unas palabras sobre tu energía y tu estado de ánimo.
4. Tras seis meses, repasa tus notas: ¿se repite alguna fase? ¿Cambia con las estaciones?

Un [calendario lunar menstrual](/aprende/calendario-lunar-menstrual) te facilita este registro. En [tu espacio de Ginergética](/auth/register), el Moonboard te muestra la fase lunar de cada día junto a tu ciclo, y en la [biblioteca](/recursos) encontrarás rituales para acompañar las distintas lunas.$md$
),
(
  'calendario-lunar-menstrual',
  'Calendario lunar menstrual: cómo empezar el tuyo',
  'Qué es un calendario lunar menstrual, qué anotar cada día y cómo empezar el tuyo en papel o en el móvil para conocer mejor tu ciclo y tus emociones.',
  'Registro del ciclo',
  'calendario lunar menstrual',
  'borrador',
  $n$Borrador redactado con ayuda de IA: necesita revisión completa de la autora.
- IMPORTANTE: el recurso «Diario Lunar Menstrual» tenía el archivo marcado como no disponible (enlace roto detectado el 2026-11-29). Comprobar que se puede descargar antes de publicar, o quitar esa mención.
- Confirmar que la descripción del Moonboard y de Mi Diario coincide con la app actual.$n$,
  $md$Un **calendario lunar menstrual** es un registro en el que anotas, día a día, tu ciclo menstrual junto a la fase de la luna y a cómo te sientes. No sirve para predecir nada con exactitud, pero sí para algo muy valioso: conocer tu propio ritmo en lugar de compararte con una media.

## Qué es exactamente

Suele tener forma de círculo dividido en unas 28 a 35 casillas, una por cada día del ciclo, porque el ciclo es eso: algo que vuelve a empezar. En cada casilla se anota el día del ciclo, la fase lunar y unas pocas palabras o un color que resuman el día. Hay quien lo llama mandala lunar o diario lunar.

## Qué anotar cada día

No hace falta escribir mucho. Elige lo que te resulte útil:

- **Día del ciclo:** el día 1 es el primer día de sangrado.
- **Fase lunar:** luna nueva, creciente, llena o menguante.
- **Sangrado:** si lo hay, y si es escaso, moderado o abundante.
- **Energía:** baja, media o alta.
- **Emociones:** una o dos palabras bastan.
- **Cuerpo:** dolor, sueño, apetito, deseo, piel.
- **Algo que quieras recordar:** un sueño, una idea, una intuición.

## Cómo empezar el tuyo

1. **Empieza hoy, no esperes a la regla.** Si no sabes en qué día del ciclo estás, anota la fecha y la luna; el día 1 llegará con tu próxima menstruación.
2. **Elige un momento fijo.** Antes de dormir funciona bien: dos minutos para repasar el día.
3. **Usa colores o símbolos.** Hacen que los patrones se vean de un vistazo.
4. **No te juzgues si se te olvida un día.** Retómalo al siguiente: lo importante es la continuidad a lo largo de varios meses.
5. **Revisa cada tres ciclos.** Compara tus registros: qué días tienes más energía, cuándo necesitas más descanso, cómo te sientes con las distintas lunas.

## En papel o en el móvil

El papel tiene algo de ritual: dibujar, colorear, ver el ciclo completo en una sola hoja. En la [biblioteca de Ginergética](/recursos) tienes un *Diario Lunar Menstrual* para descargar e imprimir, o para dibujarlo en tu cuaderno.

Si prefieres llevarlo en el móvil, en [tu espacio de Ginergética](/auth/register) puedes elegir acompañamiento lunar, menstrual o ambos. El Moonboard te muestra la fase de la luna de cada día y en Mi Diario anotas emociones, energía y creatividad, sin necesidad de introducir datos menstruales si no quieres. Crear tu espacio es gratis.

## Qué puedes descubrir

Con unos meses de registro, muchas mujeres descubren cosas como estas:

- Que su ciclo dura más (o menos) de lo que creían.
- Que hay días concretos en los que la energía cae y conviene no llenar la agenda.
- Que ciertas emociones se repiten en la misma fase del ciclo.
- Que la luna coincide con su menstruación en unas épocas y en otras no. Si te interesa este tema, lee [qué se sabe de la luna y la menstruación](/aprende/luna-y-menstruacion).

Para entender qué ocurre en tu cuerpo en cada momento, te ayudará leer sobre [las fases del ciclo menstrual](/aprende/fases-del-ciclo-menstrual).

## Lo que un calendario lunar no es

Un calendario lunar menstrual es una herramienta de autoconocimiento. **No es un método anticonceptivo** ni sirve para diagnosticar nada. Si en tus registros ves algo que te preocupa, como reglas muy dolorosas o ciclos muy irregulares, llévalos a tu consulta médica: serán de gran ayuda.$md$
),
(
  'diario-emocional-del-ciclo',
  'Diario emocional del ciclo: cómo llevarlo',
  'Un diario emocional del ciclo te ayuda a entender tus cambios de ánimo. Qué anotar cada día, preguntas para empezar y cómo leer tus notas.',
  'Registro del ciclo',
  'diario emocional del ciclo',
  'borrador',
  $n$Borrador redactado con ayuda de IA: necesita revisión completa de la autora.
- Dato a comprobar: para valorar el trastorno disfórico premenstrual se pide un registro diario prospectivo durante al menos dos ciclos (criterio DSM-5).
- 024: línea de atención a la conducta suicida en España (gratuita, 24 horas). Mantener si el público es de España; añadir otros países si hace falta.
- Confirmar la descripción de Mi Diario y de Samari (asistente virtual con IA).$n$,
  $md$Un **diario emocional del ciclo** es un registro breve y diario de cómo te sientes, puesto en relación con el día de tu ciclo menstrual. Sirve para algo muy concreto: dejar de vivir tus cambios de ánimo como algo que te pasa «porque sí» y empezar a reconocer tus propios patrones.

## Por qué registrar tus emociones

La memoria no guarda bien cómo nos sentimos. Cuando intentamos recordar el último mes, solemos quedarnos con los días más intensos y olvidar el resto. Un registro diario, aunque sea de una sola línea, te da una imagen mucho más fiel.

No es casualidad que los profesionales sanitarios pidan precisamente esto, un registro diario durante al menos dos ciclos, cuando valoran síntomas premenstruales intensos. Tu diario, además de ayudarte a ti, puede ser una información valiosa si algún día decides consultar.

## Qué anotar cada día

Bastan dos minutos. Una estructura sencilla:

- **Día del ciclo** y, si quieres, la fase de la luna.
- **Emoción principal:** alegría, calma, tristeza, enfado, ansiedad, ilusión… Intenta nombrarla con precisión.
- **Intensidad:** del 1 al 5.
- **Energía:** baja, media o alta.
- **Cuerpo:** cómo has dormido, si hay dolor, hambre o tensión.
- **Una frase libre:** lo que más te ha ocupado la cabeza hoy.

## Preguntas para cuando no sabes qué escribir

- ¿Qué me ha dado energía hoy y qué me la ha quitado?
- ¿Qué he necesitado y no me he dado?
- ¿Qué emoción se ha repetido a lo largo del día?
- ¿De qué me gustaría acordarme dentro de un mes?
- Si mi cuerpo pudiera hablar hoy, ¿qué me diría?

## Cómo leer tus notas

Al cabo de dos o tres ciclos, siéntate con tu diario y busca repeticiones:

1. **Marca las fases.** Señala dónde empieza cada regla y, si la conoces, la ovulación. Si quieres repasar qué ocurre en cada una, lee [las fases del ciclo menstrual](/aprende/fases-del-ciclo-menstrual).
2. **Busca emociones que vuelven en los mismos días.** Por ejemplo, más sensibilidad en los días previos a la regla o más ganas de socializar después.
3. **Fíjate en lo que no cambia.** Si una emoción está presente todo el mes, probablemente tiene más que ver con tu situación que con tu ciclo.
4. **Convierte lo que descubres en decisiones pequeñas:** reservar los días de más energía para lo que pide más de ti, o no programar conversaciones difíciles cuando sabes que estás más sensible.

> Conocer tu ritmo no significa resignarte a él, sino dejar de pelearte con él.

## Tu diario en Ginergética

En [tu espacio de Ginergética](/auth/register), Mi Diario te permite anotar cada día tus emociones, tu energía y tu creatividad junto a tu ciclo y la fase de la luna. Si lo deseas, Samari, el asistente virtual de la aplicación, te ofrece una reflexión sobre tu registro; es opcional y funciona con inteligencia artificial. Si prefieres el papel, puedes combinar tu diario con un [calendario lunar menstrual](/aprende/calendario-lunar-menstrual).

## Cuándo pedir ayuda

Es normal que el ánimo cambie a lo largo del ciclo. Pero si en tus registros ves que, cada mes, en los días previos a la regla aparecen tristeza profunda, ansiedad intensa, irritabilidad que afecta a tus relaciones o pensamientos de hacerte daño, pide ayuda a un profesional sanitario: el trastorno disfórico premenstrual existe y tiene tratamiento. Si en algún momento piensas en hacerte daño, llama al **024**, la línea de atención a la conducta suicida, gratuita y disponible las 24 horas en España.$md$
)
on conflict (slug) do nothing;

commit;
