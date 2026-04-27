import { useMemo, useState } from "react";

type FsNode = {
  id: string;
  name: string;
  path: string;
  type: "folder" | "file" | "app";
  children?: FsNode[];
};

type FileExplorerAppProps = {
  onOpenTerminal: () => void;
  onOpenNotes: () => void;
  onOpenBrowser: () => void;
  onOpenNews: () => void;
};

const linuxTree: FsNode[] = [
  {
    id: "home",
    name: "home",
    path: "/home",
    type: "folder",
    children: [
      {
        id: "operator",
        name: "operator",
        path: "/home/operator",
        type: "folder",
        children: [
          {
            id: "desktop",
            name: "Desktop",
            path: "/home/operator/Desktop",
            type: "folder",
            children: [
              { id: "news",     name: "World_News.live",        path: "/home/operator/Desktop/World_News.live",        type: "app" },
              { id: "kali",     name: "Kali-Core",              path: "/home/operator/Desktop/Kali-Core",              type: "app" },
              { id: "notes",    name: "Field-Notes",            path: "/home/operator/Desktop/Field-Notes",            type: "app" },
              {
                id: "browser",
                name: "Ghost-Browser",
                path: "/home/operator/Desktop/Ghost-Browser",
                type: "app"
              },
              { id: "ops-file", name: "OPERATIONS_H2S.txt",     path: "/home/operator/OPERATIONS_H2S.txt",             type: "file" }
            ]
          },
          { id: "logbook", name: "logbook.txt", path: "/home/operator/logbook.txt", type: "file" }
        ]
      }
    ]
  },
  { id: "etc", name: "etc", path: "/etc", type: "folder" },
  { id: "var", name: "var", path: "/var", type: "folder" }
];

function flatten(nodes: FsNode[]): FsNode[] {
  return nodes.flatMap((node) => [node, ...(node.children ? flatten(node.children) : [])]);
}

const flattenedNodes = flatten(linuxTree);

export function FileExplorerApp({ onOpenTerminal, onOpenNotes, onOpenBrowser, onOpenNews }: FileExplorerAppProps) {
  const [activeNodeId, setActiveNodeId] = useState<string>("desktop");

  const activeNode = useMemo(() => {
    return flattenedNodes.find((node) => node.id === activeNodeId) ?? flattenedNodes[0];
  }, [activeNodeId]);

  const launchSelectedApp = (): void => {
    if (activeNode.name === "Kali-Core") {
      onOpenTerminal();
      return;
    }
    if (activeNode.name === "Field-Notes") {
      onOpenNotes();
      return;
    }
    if (activeNode.name === "Ghost-Browser") {
      onOpenBrowser();
      return;
    }
    if (activeNode.name === "World_News.live") {
      onOpenNews();
    }
  };

  return (
    <div className="explorer-app">
      <aside className="explorer-sidebar">
        <div className="explorer-section-title">Filesystem</div>
        {flattenedNodes.map((node) => (
          <button
            key={node.id}
            type="button"
            className={`explorer-item ${activeNode.id === node.id ? "is-active" : ""}`}
            onClick={() => setActiveNodeId(node.id)}
          >
            <span className="explorer-item-icon">
              {node.type === "folder" ? "DIR" : node.type === "app" ? "APP" : "FILE"}
            </span>
            <span>{node.name}</span>
          </button>
        ))}
      </aside>

      <section className="explorer-preview">
        <div className="explorer-topbar">
          <span>{activeNode.path}</span>
          {activeNode.type === "app" && (
            <button type="button" onClick={launchSelectedApp}>
              Launch App
            </button>
          )}
        </div>

        {activeNode.type === "app" ? (
          <div className="explorer-folder-hint">
            <p>Executable app detectee: {activeNode.name}</p>
            <button type="button" onClick={launchSelectedApp}>
              Run
            </button>
          </div>
        ) : activeNode.type === "file" ? (
          <div className="explorer-folder-hint">
            <p>logbook.txt</p>
            <pre className="explorer-file-preview">[22:18] Ghost relay stable.\n[22:23] H0pe online.</pre>
          </div>
        ) : (
          <div className="explorer-folder-hint">
            <p>Dossier Linux: {activeNode.name}</p>
          </div>
        )}
      </section>
    </div>
  );
}
