import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";
import { publicMetadata } from "@/lib/seo";
import MisDatos from "./MisDatos";
import policy from "../politica-cookies/politica.module.css";
import styles from "./privacidad.module.css";

export const metadata = publicMetadata(
  "Política de privacidad",
  "Qué datos trata Ginergética, para qué, con quién los comparte y cómo ejercer tus derechos.",
  "/privacidad",
);

const CONTACT_EMAIL = "samariluz@uantak.com";
const LAST_UPDATED = "30 de noviembre de 2026";

const SECTIONS = [
  { id: "responsable", title: "Quién cuida tus datos" },
  { id: "datos", title: "Qué datos tratamos" },
  { id: "cuerpo", title: "Datos de tu ciclo y tu cuerpo" },
  { id: "finalidades", title: "Para qué y con qué base legal" },
  { id: "samari", title: "Samari y la inteligencia artificial" },
  { id: "proveedores", title: "Con quién los compartimos" },
  { id: "conservacion", title: "Cuánto tiempo los guardamos" },
  { id: "derechos", title: "Tus derechos" },
  { id: "seguridad", title: "Seguridad" },
  { id: "menores", title: "Menores de edad" },
  { id: "cambios", title: "Cambios en esta política" },
] as const;

function SectionTitle({ index }: { index: number }) {
  const { id, title } = SECTIONS[index];
  return (
    <h2 id={`${id}-title`}>
      <span>{String(index + 1).padStart(2, "0")}</span>
      {title}
    </h2>
  );
}

function Section({ index, children }: { index: number; children: React.ReactNode }) {
  const { id } = SECTIONS[index];
  return (
    <section id={id} aria-labelledby={`${id}-title`}>
      <SectionTitle index={index} />
      {children}
    </section>
  );
}

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function PoliticaPrivacidad() {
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
        <p className={policy.eyebrow}>Tu privacidad</p>
        <h1>
          Política de <em>privacidad.</em>
        </h1>
        <p className={policy.lead}>
          Tu ciclo, tu camino vital y tus emociones pertenecen a tu espacio personal.
          En <strong>Ginergética</strong> tratamos solo los datos que necesitamos
          para acompañarte, no los vendemos y no los usamos para publicidad
          segmentada.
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
              El responsable del tratamiento de tus datos es <strong>Ginergética</strong>.
              Para cualquier cuestión sobre privacidad o para ejercer tus derechos,
              escríbenos a {mail}.
            </p>
          </Section>

          <Section index={1}>
            <p>Tratamos únicamente los datos que tú nos das o que genera tu uso de la plataforma:</p>
            <dl className={policy.types}>
              <div>
                <dt>Cuenta</dt>
                <dd>
                  Correo electrónico, contraseña (que se guarda cifrada y nunca vemos),
                  nombre visible y, si la subes, tu imagen de perfil.
                </dd>
              </div>
              <div>
                <dt>Tu experiencia</dt>
                <dd>
                  La modalidad que eliges (lunar, menstrual o ambas), la fecha de inicio
                  de tu recorrido, tu etapa de Mi Camino, tu intención, tu zona horaria
                  y los recursos que marcas como favoritos.
                </dd>
              </div>
              <div>
                <dt>Mi Diario</dt>
                <dd>
                  Las emociones, niveles de energía, creatividad y espiritualidad, y las
                  notas que escribes en cada registro.
                </dd>
              </div>
              <div>
                <dt>Suscripción</dt>
                <dd>
                  Tu plan, el estado de la suscripción y el identificador que nos
                  facilita PayPal. Nunca vemos ni guardamos los datos de tu tarjeta o
                  cuenta bancaria.
                </dd>
              </div>
              <div>
                <dt>Datos técnicos</dt>
                <dd>
                  La sesión iniciada, si estás conectada en este momento (visible solo
                  para las administradoras), tu elección sobre cookies y una huella
                  cifrada de tu dirección IP que usamos para evitar abusos.
                </dd>
              </div>
            </dl>
          </Section>

          <Section index={2}>
            <p>
              Si activas el seguimiento menstrual, guardamos la fecha de inicio de tu
              menstruación, la duración de tu ciclo, si es irregular y la fase que
              declaras. Son datos relativos a la salud, una categoría especialmente
              protegida por el Reglamento General de Protección de Datos (RGPD).
            </p>
            <ul className={styles.list}>
              <li>
                <strong>Son opcionales.</strong> Puedes usar Ginergética solo con el
                ciclo lunar, sin compartir nada sobre tu cuerpo.
              </li>
              <li>
                <strong>Los tratamos con tu consentimiento explícito,</strong> que te
                pedimos antes de activar el seguimiento corporal.
              </li>
              <li>
                <strong>Puedes retirarlo cuando quieras</strong> eligiendo «Solo ciclo
                lunar»: en ese momento borramos tu configuración corporal.
              </li>
              <li>
                <strong>No los enviamos a Samari</strong> ni a ningún servicio de
                inteligencia artificial.
              </li>
            </ul>
          </Section>

          <Section index={3}>
            <ul className={styles.list}>
              <li>
                <strong>Crear y mantener tu cuenta y ofrecerte el servicio</strong>{" "}
                (calendario, diario, recursos, Mi Camino): ejecución del contrato que
                aceptas al registrarte.
              </li>
              <li>
                <strong>Seguimiento menstrual y corporal:</strong> tu consentimiento
                explícito.
              </li>
              <li>
                <strong>Gestionar tu suscripción y los pagos:</strong> ejecución del
                contrato y cumplimiento de obligaciones legales, como las fiscales.
              </li>
              <li>
                <strong>Reflexiones y conversaciones con Samari:</strong> ejecución del
                contrato, solo cuando tú las pides.
              </li>
              <li>
                <strong>Seguridad y prevención de abusos</strong> (límites de uso,
                control de accesos): nuestro interés legítimo en proteger la
                plataforma y a quienes la usan.
              </li>
              <li>
                <strong>Cookies opcionales:</strong> tu consentimiento. Lo explicamos en
                la <Link href="/politica-cookies">política de cookies</Link>.
              </li>
            </ul>
          </Section>

          <Section index={4}>
            <p>
              Samari, la guía de Ginergética, funciona con modelos de OpenAI. Cuando
              conversas con ella o le pides una reflexión, enviamos a OpenAI tu nombre
              visible, el día de tu recorrido lunar o simbólico, el arquetipo de ese
              día y tus seis registros más recientes del diario, junto con lo que
              escribes.
            </p>
            <p>
              Pedimos a OpenAI que no almacene estas conversaciones, y te identificamos
              ante ella con un código seudónimo, nunca con tu correo. OpenAI puede
              conservarlas durante un tiempo limitado solo para detectar abusos, y no
              las usa para entrenar sus modelos. Nosotras tampoco guardamos el
              historial de tus conversaciones. Si no quieres compartir estos datos,
              basta con no usar Samari.
            </p>
          </Section>

          <Section index={5}>
            <p>
              No vendemos ni cedemos tus datos. Solo los comparten los proveedores que
              necesitamos para prestar el servicio, que actúan como encargados del
              tratamiento siguiendo nuestras instrucciones:
            </p>
            <ul className={styles.list}>
              <li>
                <strong>Supabase:</strong> base de datos, autenticación y almacenamiento
                de imágenes de perfil.
              </li>
              <li>
                <strong>OpenAI:</strong> las respuestas de Samari, en los términos
                descritos arriba.
              </li>
              <li>
                <strong>PayPal:</strong> el cobro de las suscripciones. PayPal trata
                tus datos de pago como responsable independiente, según su propia
                política de privacidad.
              </li>
              <li>
                <strong>Proveedor de alojamiento web,</strong> que sirve la aplicación.
              </li>
            </ul>
            <p>
              Algunos de estos proveedores pueden tratar datos fuera del Espacio
              Económico Europeo. En ese caso lo hacen con las garantías que exige el
              RGPD, como el Marco de Privacidad de Datos UE-EE. UU. o las cláusulas
              contractuales tipo de la Comisión Europea. También comunicaremos datos a
              las autoridades cuando una ley nos obligue.
            </p>
          </Section>

          <Section index={6}>
            <ul className={styles.list}>
              <li>
                <strong>Tu cuenta, experiencia y diario:</strong> mientras tu cuenta
                esté activa. Cuando la eliminas, borramos tu perfil, tus preferencias,
                tus ciclos y tus registros.
              </li>
              <li>
                <strong>Datos corporales:</strong> hasta que retires tu consentimiento
                o elimines tu cuenta.
              </li>
              <li>
                <strong>Datos de facturación:</strong> durante los plazos que exige la
                legislación fiscal y mercantil.
              </li>
              <li>
                <strong>Huella cifrada de tu IP:</strong> se elimina automáticamente a
                los dos días.
              </li>
            </ul>
          </Section>

          <Section index={7}>
            <p>En cualquier momento puedes:</p>
            <ul className={styles.list}>
              <li><strong>Acceder</strong> a tus datos y recibir una copia.</li>
              <li><strong>Rectificar</strong> los que sean inexactos.</li>
              <li><strong>Suprimirlos</strong> y eliminar tu cuenta.</li>
              <li><strong>Oponerte</strong> a un tratamiento o pedir que lo limitemos.</li>
              <li><strong>Portarlos</strong> a otro servicio en un formato estándar.</li>
              <li>
                <strong>Retirar tu consentimiento,</strong> sin que afecte a lo tratado
                antes.
              </li>
            </ul>
            <p>
              Muchos los puedes ejercer tú misma desde la herramienta de abajo y desde
              tu espacio. Para el resto, o para eliminar tu cuenta, escríbenos a {mail}{" "}
              y te responderemos en un plazo máximo de un mes. Si crees que no hemos
              atendido bien tu solicitud, puedes reclamar ante la{" "}
              <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">
                Agencia Española de Protección de Datos
              </a>
              .
            </p>
            <div id="tus-datos" className={styles.anchor}>
              <MisDatos />
            </div>
          </Section>

          <Section index={8}>
            <p>
              Tus datos viajan cifrados y cada usuaria solo puede leer los suyos: la
              base de datos lo impide con reglas de acceso por fila. Las claves de los
              servicios externos nunca llegan a tu navegador, y limitamos el número de
              peticiones para frenar usos abusivos.
            </p>
          </Section>

          <Section index={9}>
            <p>
              Ginergética está pensada para personas de 14 años o más. Si tienes menos
              de 14 años, necesitas el consentimiento de tu madre, padre o tutor
              legal. Si detectamos una cuenta de una menor de 14 años sin ese
              consentimiento, la eliminaremos.
            </p>
          </Section>

          <Section index={10}>
            <p>
              Si cambiamos algo importante de esta política te lo avisaremos en la
              plataforma antes de que entre en vigor. La fecha de la última
              actualización aparece siempre al inicio de esta página.
            </p>
          </Section>
        </article>
      </div>
    </main>
  );
}
