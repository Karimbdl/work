import { useMemo, useState } from "react";

type BrowserAppProps = {
  onOpenNews: () => void;
};

const pages: Record<string, { title: string; body: string }> = {
  "intranet.h2s": {
    title: "H2S Intranet",
    body: "Portail interne. Acces missions, relais et contrats noirs."
  },
  "gov-unique.net": {
    title: "Gouvernement Unique",
    body: "Site officiel: conformite, notation civique et annonces de recrutement automatise."
  },
  "district7.wire": {
    title: "District 7 Wire",
    body: "Flux local: coupures reseau, raids numeriques et appels anonymes."
  }
};

export function BrowserApp({ onOpenNews }: BrowserAppProps) {
  const [url, setUrl] = useState("intranet.h2s");
  const [activeUrl, setActiveUrl] = useState("intranet.h2s");

  const page = useMemo(() => pages[activeUrl] ?? {
    title: "404 Relay",
    body: "Aucune route vers cette destination."
  }, [activeUrl]);

  return (
    <div className="browser-app">
      <div className="browser-toolbar">
        <input value={url} onChange={(event) => setUrl(event.target.value)} className="browser-url" />
        <button type="button" onClick={() => setActiveUrl(url.trim().toLowerCase())}>Go</button>
        <button type="button" onClick={onOpenNews}>Open News Wire</button>
      </div>

      <div className="browser-page">
        <h3>{page.title}</h3>
        <p>{page.body}</p>
        <div className="browser-links">
          <button type="button" onClick={() => { setUrl("intranet.h2s"); setActiveUrl("intranet.h2s"); }}>intranet.h2s</button>
          <button type="button" onClick={() => { setUrl("district7.wire"); setActiveUrl("district7.wire"); }}>district7.wire</button>
          <button type="button" onClick={() => { setUrl("gov-unique.net"); setActiveUrl("gov-unique.net"); }}>gov-unique.net</button>
        </div>
      </div>
    </div>
  );
}
