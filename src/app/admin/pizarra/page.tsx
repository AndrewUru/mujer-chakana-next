import { redirect } from "next/navigation";

// La pizarra libre se sustituyó por el roadmap del equipo.
export default function PizarraPage() {
  redirect("/admin/roadmap");
}
