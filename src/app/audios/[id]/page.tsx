import { permanentRedirect } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

// Ruta antigua: el detalle de cualquier recurso (audio incluido) vive en /recursos/[id],
// con su reproductor. Se conserva la URL para que los enlaces viejos sigan llegando.
export default async function AudioRedirect({ params }: Props) {
  const { id } = await params;
  // params.id llega ya codificado: no volver a codificarlo.
  permanentRedirect(`/recursos/${id}`);
}
