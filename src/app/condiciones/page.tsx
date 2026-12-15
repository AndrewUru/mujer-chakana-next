import { AccountLink } from "@/components/AccountLink";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";
import { publicMetadata } from "@/lib/seo";
import policy from "../politica-cookies/politica.module.css";
import styles from "../privacidad/privacidad.module.css";

export const metadata = publicMetadata(
  "Condiciones del servicio",
  "Las condiciones que rigen el uso de Ginergética: cuenta, membresía, pagos, cancelación y uso de los contenidos.",
  "/condiciones",
);

const CONTACT_EMAIL = "samariluz@uantak.com";
const LAST_UPDATED = "5 de diciembre de 2026";

const SECTIONS = [
  { id: "aceptacion", title: "Quiénes somos y qué aceptas" },
  { id: "servicio", title: "Qué ofrece Ginergética" },
  { id: "salud", title: "No sustituye la atención médica" },
  { id: "cuenta", title: "Tu cuenta" },
  { id: "membresia", title: "Membresía, precios y pagos" },
  { id: "cancelacion", title: "Cancelación y desistimiento" },
  { id: "samari", title: "Samari" },
  { id: "uso", title: "Uso responsable" },
  { id: "contenidos", title: "Contenidos y propiedad intelectual" },
  { id: "disponibilidad", title: "Disponibilidad y responsabilidad" },
  { id: "baja", title: "Suspensión y baja" },
  { id: "cambios", title: "Cambios en estas condiciones" },
  { id: "ley", title: "Ley aplicable y contacto" },
] as const;

function Section({ index, children }: { index: number; children: React.ReactNode }) {
  const { id, title } = SECTIONS[index];
  return (
    <section id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>
        <span>{String(index + 1).padStart(2, "0")}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function CondicionesServicio() {
  return (
    <main className={policy.page}>
      <header className={policy.topbar}>
        <Link href="/" className={policy.back}>
          <ArrowLeft size={15} aria-hidden="true" />
          Volver al inicio
        </Link>
        <BrandLogo className={policy.brand} />
      </header>

      <div className={policy.hero}>
        <p className={policy.eyebrow}>Acuerdo de uso</p>
        <h1>
          Condiciones del <em>servicio.</em>
        </h1>
        <p className={policy.lead}>
          Estas condiciones explican cómo funciona <strong>Ginergética</strong>, qué
          puedes esperar de nosotras y qué esperamos de ti. Las hemos escrito para
          que se entiendan sin letra pequeña.
        </p>
        <p className={styles.updated}>Última actualización: {LAST_UPDATED}</p>
      </div>

      <div className={policy.layout}>
        <nav className={policy.index} aria-label="En esta página">
          <p>En esta página</p>
          <ol>
            {SECTIONS.map(({ id, title }, index) => (
              <li key={id}>
                <a href={`#${id}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className={`${policy.article} ${styles.prose}`}>
          <Section index={0}>
            <p>
              Ginergética es una plataforma de autoconocimiento femenino ofrecida por{" "}
              <strong>Ginergética</strong>, a la que puedes escribir en {mail}.
            </p>
            <p>
              Al crear una cuenta o usar la plataforma aceptas estas condiciones y
              nuestra <Link href="/privacidad">política de privacidad</Link>. Si no
              estás de acuerdo con ellas, no utilices el servicio.
            </p>
          </Section>

          <Section index={1}>
            <p>
              Ginergética te acompaña a observar tus ciclos y tus emociones desde una
              mirada simbólica y espiritual:
            </p>
            <ul className={styles.list}>
              <li>
                <strong>Acceso gratuito:</strong> tu Moonboard, el calendario lunar,
                Mi Diario y una parte de la biblioteca de recursos.
              </li>
              <li>
                <strong>Membresía:</strong> además, rituales en PDF, audios diarios y
                el resto de recursos de la biblioteca.
              </li>
              <li>
                <strong>Samari:</strong> una guía conversacional que genera
                reflexiones a partir de lo que tú le cuentas.
              </li>
            </ul>
          </Section>

          <Section index={2}>
            <p>
              Los contenidos de Ginergética, incluidos los arquetipos, las fases y las
              reflexiones de Samari, tienen un propósito de bienestar y
              autoconocimiento. <strong>No son consejo médico, psicológico ni
              terapéutico</strong>, ni sirven para diagnosticar o tratar ninguna
              condición.
            </p>
            <ul className={styles.list}>
              <li>
                El seguimiento del ciclo es orientativo. <strong>No es un método
                anticonceptivo</strong> ni sirve para planificar o evitar un
                embarazo.
              </li>
              <li>
                Ante cualquier síntoma, duda sobre tu salud o malestar emocional,
                consulta con una profesional sanitaria.
              </li>
              <li>
                Si estás en una situación de crisis o riesgo, llama al{" "}
                <a href="tel:112">112</a> o a la línea de atención a la conducta
                suicida, el <a href="tel:024">024</a>.
              </li>
            </ul>
          </Section>

          <Section index={3}>
            <ul className={styles.list}>
              <li>
                Puedes registrarte con tu correo o con tu cuenta de Google. Necesitas
                tener al menos 14 años.
              </li>
              <li>
                La cuenta es personal: no la compartas y mantén tu contraseña a
                salvo. Avísanos en {mail} si crees que alguien ha accedido a ella sin
                permiso.
              </li>
              <li>
                Los datos que introduces deben ser tuyos. Eres responsable de lo que
                se haga desde tu cuenta.
              </li>
            </ul>
          </Section>

          <Section index={4}>
            <ul className={styles.list}>
              <li>
                Ofrecemos una membresía <strong>mensual</strong> y otra{" "}
                <strong>anual</strong>. El precio vigente de cada una aparece en la
                página de <Link href="/suscripcion">Planes</Link> antes de que
                contrates.
              </li>
              <li>
                Los pagos se procesan a través de <strong>PayPal</strong>, sujetos
                también a sus condiciones. Nunca vemos los datos de tu tarjeta o
                cuenta bancaria.
              </li>
              <li>
                <strong>La membresía se renueva automáticamente</strong> al final de
                cada periodo, mensual o anual, y PayPal realiza el cobro
                correspondiente hasta que la canceles.
              </li>
              <li>
                Si cambiamos el precio, te avisaremos con antelación. El nuevo precio
                se aplicará en la siguiente renovación, y podrás cancelar antes si no
                estás de acuerdo.
              </li>
              <li>
                Si un cobro falla o PayPal suspende la suscripción, el acceso a la
                membresía se desactiva y tu cuenta pasa al acceso gratuito.
              </li>
            </ul>
          </Section>

          <Section index={5}>
            <p>
              <strong>Puedes cancelar cuando quieras</strong> desde{" "}
              <AccountLink href="/suscripcion/gestionar">Gestionar mi suscripción</AccountLink> o
              desde tu cuenta de PayPal. Al cancelar, PayPal deja de realizar cobros y
              conservas el acceso a los contenidos de la membresía hasta el final del
              periodo que ya has pagado. Después, tu cuenta, tu diario y el acceso
              gratuito se mantienen.
            </p>
            <p>
              <strong>Derecho de desistimiento:</strong> como consumidora, dispones de
              14 días naturales desde la contratación para desistir sin necesidad de
              justificarlo. Escríbenos a {mail} dentro de ese plazo y te
              devolveremos el importe pagado en un máximo de 14 días, por el mismo
              medio de pago.
            </p>
            <p>
              Pasado ese plazo, la cancelación evita los cobros futuros, pero no da
              derecho a reembolsar los periodos ya pagados, salvo que la ley lo exija.
            </p>
          </Section>

          <Section index={6}>
            <p>
              Samari funciona con inteligencia artificial. Sus respuestas se generan
              automáticamente y pueden ser inexactas o no ajustarse a tu situación.
              Úsalas como invitación a la reflexión, no como una verdad ni como
              consejo profesional. En la{" "}
              <Link href="/privacidad#samari">política de privacidad</Link> te
              contamos qué datos se usan para generarlas.
            </p>
          </Section>

          <Section index={7}>
            <p>Para cuidar la plataforma y a quienes la usan, te comprometes a no:</p>
            <ul className={styles.list}>
              <li>Usar Ginergética para fines ilegales o para dañar a otras personas.</li>
              <li>
                Intentar acceder a cuentas ajenas, a partes restringidas del servicio
                o a sus sistemas.
              </li>
              <li>
                Automatizar el acceso, extraer contenidos de forma masiva o saturar el
                servicio, incluido Samari.
              </li>
              <li>Suplantar a otra persona o dar datos falsos de forma deliberada.</li>
            </ul>
          </Section>

          <Section index={8}>
            <p>
              Los textos, audios, rituales, ilustraciones, guías, la marca y el diseño
              de Ginergética nos pertenecen o tenemos licencia para usarlos. Puedes
              disfrutarlos para tu uso personal, pero no copiarlos, distribuirlos,
              venderlos ni compartirlos públicamente sin nuestro permiso por escrito.
            </p>
            <p>
              Lo que escribes en tu diario es tuyo. Solo lo usamos para prestarte el
              servicio, como explica la política de privacidad.
            </p>
          </Section>

          <Section index={9}>
            <p>
              Trabajamos para que Ginergética esté siempre disponible, pero puede haber
              interrupciones por mantenimiento, fallos técnicos o causas ajenas a
              nosotras. Podemos mejorar, cambiar o retirar contenidos y funciones. Si
              un cambio afecta de forma importante a la membresía que has pagado, te
              avisaremos.
            </p>
            <p>
              Respondemos de los daños que causemos por incumplir estas condiciones,
              dentro de lo que permite la ley. No respondemos de las decisiones que
              tomes basándote en los contenidos ni de las interrupciones que no
              dependan de nosotras. Nada de esto limita los derechos que te reconoce
              la normativa de protección de las personas consumidoras.
            </p>
          </Section>

          <Section index={10}>
            <p>
              Puedes dejar de usar Ginergética cuando quieras y pedirnos que eliminemos
              tu cuenta escribiendo a {mail}. Recuerda cancelar antes tu membresía.
            </p>
            <p>
              Si incumples estas condiciones de forma grave o reiterada, podremos
              suspender o cerrar tu cuenta. Salvo que la ley o la seguridad del
              servicio lo impidan, te avisaremos antes y te explicaremos el motivo.
            </p>
          </Section>

          <Section index={11}>
            <p>
              Podemos actualizar estas condiciones cuando cambie el servicio o la
              normativa. Si el cambio es importante, te avisaremos en la plataforma
              con antelación. Si sigues usando Ginergética después, entenderemos que
              aceptas la nueva versión. Si no estás de acuerdo, puedes cancelar tu
              membresía y darte de baja.
            </p>
          </Section>

          <Section index={12}>
            <p>
              Estas condiciones se rigen por la legislación española. Si surge un
              conflicto, escríbenos primero a {mail}: intentaremos resolverlo de forma
              amistosa. Si actúas como consumidora, podrás acudir a los juzgados de tu
              domicilio.
            </p>
          </Section>
        </article>
      </div>
    </main>
  );
}
