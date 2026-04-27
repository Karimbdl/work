import { useEffect, useState } from "react";

const NOTES_STORAGE_KEY = "h2s.notes.content";

export function NotesApp() {
  const [content, setContent] = useState<string>("# Notes operateur\n- Scanner gateway 10.0.4.2\n- Supprimer citizen_data.csv\n");

  useEffect(() => {
    const stored = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (stored !== null) {
      setContent(stored);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(NOTES_STORAGE_KEY, content);
  }, [content]);

  return (
    <div className="notes-app">
      <header className="notes-header">Field Notes :: autosave</header>
      <textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        className="notes-editor"
        placeholder="Ecris tes procedures ici..."
      />
    </div>
  );
}
