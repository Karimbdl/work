import { useEffect, useMemo, useState } from "react";

type NewsItem = {
  id: string;
  headline: string;
  source: string;
  severity: "info" | "alert" | "critical";
};

const initialNews: NewsItem[] = [
  {
    id: "n1",
    headline: "Grand Surplus: 42% des analystes cyber remplaces cette annee.",
    source: "Wire-Civic",
    severity: "critical"
  },
  {
    id: "n2",
    headline: "Le Gouvernement Unique deploie un nouveau score de loyauté reseau.",
    source: "GovCast",
    severity: "alert"
  },
  {
    id: "n3",
    headline: "District 7 subit des coupures ciblant les noeuds independants.",
    source: "D7 Relay",
    severity: "alert"
  }
];

const rotatingHeadlines = [
  "H2S signale une hausse des effacements de dette numerique.",
  "Les contrats cyber etatiques exigent désormais une conformité neuronale.",
  "Un collectif anonyme diffuse des archives compromettantes sur District 9.",
  "Les micro-entreprises cyber ferment en chaine face aux IA de supervision."
];

export function NewsFeedApp() {
  const [feed, setFeed] = useState<NewsItem[]>(initialNews);

  useEffect(() => {
    let index = 0;
    const timer = window.setInterval(() => {
      const nextHeadline = rotatingHeadlines[index % rotatingHeadlines.length];
      index += 1;
      const generatedItem: NewsItem = {
        id: `live-${Date.now()}-${index}`,
        headline: nextHeadline,
        source: "LiveWire",
        severity: index % 2 === 0 ? "info" : "alert"
      };
      setFeed((prev) => [
        generatedItem,
        ...prev
      ].slice(0, 8));
    }, 4200);

    return () => window.clearInterval(timer);
  }, []);

  const tickerText = useMemo(() => feed.map((item) => item.headline).join("   //   "), [feed]);

  return (
    <div className="news-app">
      <header className="news-header">World News Live Wire</header>

      <div className="news-ticker-wrap">
        <div className="news-ticker-track">{tickerText}</div>
      </div>

      <section className="news-feed-list">
        {feed.map((item) => (
          <article key={item.id} className={`news-card severity-${item.severity}`}>
            <div className="news-meta">{item.source}</div>
            <p>{item.headline}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
