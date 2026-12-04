import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import LoginForm from "@/components/LoginForm";
import BrandLogo from "@/components/ui/BrandLogo";
import styles from "./login.module.css";

export default function LoginPage() {
  return (
    <main className={styles.gateway}>
      <Image src="/cielo-ui.webp" alt="" fill priority sizes="100vw" className={styles.landscape} />
      <div className={styles.veil} aria-hidden="true" />
      <header className={styles.header}>
        <BrandLogo href="/" />
        <Link href="/" className={styles.back}><ArrowLeft size={14} /> Volver al inicio</Link>
      </header>

      <div className={styles.stage}>
        <section className={styles.story} aria-labelledby="arrival-title">
          <p className={styles.eyebrow}><span /> Un espacio para volver a ti</p>
          <h1 id="arrival-title">Tu ritmo.<br />{" "}Tu refugio.<br /><em>Tu regreso.</em></h1>
          <p className={styles.intro}>Hay un lugar donde cada parte de tu ciclo tiene sentido. Tus registros, tus rituales y tu próximo descubrimiento te esperan aquí.</p>
          <div className={styles.moon} aria-hidden="true">
            <div className={styles.orbit} />
            <Image src="/Luna-llena.webp" alt="" width={250} height={250} sizes="(max-width: 760px) 120px, 250px" />
            <span>Todo vuelve a comenzar</span>
          </div>
          <div className={styles.chapters}><span>01 / Observar</span><span>02 / Sentir</span><span>03 / Habitar</span></div>
        </section>

        <section className={styles.panel} aria-labelledby="login-title" data-field-surface="dark">
          <div className={styles.panelHeading}>
            <span className={styles.eyebrow}>Tu espacio personal</span>
            <h2 id="login-title">Bienvenida<br />{" "}<em>de vuelta.</em></h2>
            <p>Inicia sesión para continuar tu recorrido.</p>
          </div>
          <LoginForm />
          <p className={styles.note}>Con Google puedes entrar o crear tu cuenta en un paso. Si te registraste con contraseña, confirma primero tu correo. Al crear tu cuenta aceptas las <Link href="/condiciones">condiciones del servicio</Link> y la <Link href="/privacidad">política de privacidad</Link>.</p>
        </section>
      </div>

      <footer className={styles.footer}>
        <span>Un ciclo a la vez. A tu manera.</span>
        <Link href="/auth/register">Comienza tu recorrido <ArrowUpRight size={15} /></Link>
      </footer>
    </main>
  );
}
