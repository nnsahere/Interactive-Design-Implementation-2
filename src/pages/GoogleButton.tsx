// =============================================================
// GoogleButton.tsx — Tombol "Masuk dengan Google" (Google Identity Services).
// =============================================================
import { useEffect, useRef } from "react";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

export default function GoogleButton({ onCredential }: { onCredential: (c: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;

  useEffect(() => {
    if (!CLIENT_ID) return;
    const render = () => {
      const id = (window as any).google?.accounts.id;
      if (!id || !box.current) return;
      id.initialize({ client_id: CLIENT_ID, callback: (r: { credential: string }) => handler.current(r.credential) });
      id.renderButton(box.current, { theme: "outline", size: "large", width: 320 });
    };
    if ((window as any).google) return render();
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = render;
    document.head.appendChild(script);
  }, []);

  if (!CLIENT_ID) return <p style={{ textAlign: "center", fontSize: 13 }}>Login Google belum diatur.</p>;
  return <div ref={box} style={{ display: "flex", justifyContent: "center" }} />;
}
