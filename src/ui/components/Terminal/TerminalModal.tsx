import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { eventBus } from "../../../game/core/EventBus";
import type { TerminalMessagePayload, TerminalOpenPayload } from "../../../game/core/EventBus";
import {
  getDirectoryEntries,
  pathType,
  readVirtualFile,
  resolvePath,
  runTerminalCommand,
  type TerminalState
} from "./terminalEngine";

type TerminalLine = {
  id: string;
  from: string;
  text: string;
};

export function TerminalModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [context, setContext] = useState<TerminalOpenPayload | null>(null);
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [command, setCommand] = useState("");
  const [selectedPath, setSelectedPath] = useState<string>("/home/operator");
  const [bootFlicker, setBootFlicker] = useState(false);
  const [state, setState] = useState<TerminalState>({
    cwd: "/home/operator",
    connectedHost: null
  });
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOpen = (payload: TerminalOpenPayload) => {
      setContext(payload);
      setLines([]);
      setCommand("");
      setSelectedPath("/home/operator");
      setState({ cwd: "/home/operator", connectedHost: null });
      setBootFlicker(true);
      setIsOpen(true);
    };

    const handleClose = () => {
      setIsOpen(false);
      setContext(null);
      setLines([]);
      setCommand("");
      setSelectedPath("/home/operator");
      setBootFlicker(false);
    };

    const handleMessage = (payload: TerminalMessagePayload) => {
      setLines((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          from: payload.from,
          text: payload.text
        }
      ]);
    };

    eventBus.on("terminal:open", handleOpen);
    eventBus.on("terminal:close", handleClose);
    eventBus.on("terminal:message", handleMessage);

    return () => {
      eventBus.off("terminal:open", handleOpen);
      eventBus.off("terminal:close", handleClose);
      eventBus.off("terminal:message", handleMessage);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const timer = window.setTimeout(() => {
      setBootFlicker(false);
    }, 1200);

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  const title = useMemo(() => {
    if (!context) {
      return "Terminal";
    }
    return `Terminal - ${context.terminalId}`;
  }, [context]);

  const promptHost = state.connectedHost ?? "H2S_NetNode";
  const promptLabel = `[user@${promptHost} ~]$`;

  const directoryEntries = useMemo(() => {
    const entries = getDirectoryEntries(state.cwd).map((name) => {
      const absolutePath = resolvePath(state.cwd, name);
      return {
        name,
        absolutePath,
        type: pathType(absolutePath)
      };
    });

    return entries.sort((a, b) => {
      if (a.type === b.type) {
        return a.name.localeCompare(b.name);
      }
      return a.type === "dir" ? -1 : 1;
    });
  }, [state.cwd]);

  const selectedFileContent = useMemo(() => {
    if (pathType(selectedPath) !== "file") {
      return null;
    }
    return readVirtualFile(selectedPath);
  }, [selectedPath]);

  const pushLine = (from: string, text: string): void => {
    setLines((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        from,
        text
      }
    ]);
  };

  const openPathFromExplorer = (absolutePath: string): void => {
    const type = pathType(absolutePath);
    setSelectedPath(absolutePath);

    if (type === "dir") {
      setState((prev) => ({ ...prev, cwd: absolutePath }));
      pushLine("explorer", `cd ${absolutePath}`);
      return;
    }

    if (type === "file") {
      const content = readVirtualFile(absolutePath) ?? "";
      pushLine("explorer", `cat ${absolutePath}`);
      if (content) {
        pushLine("system", content);
      }
    }
  };

  const stopKeyPropagation = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    event.stopPropagation();
    const nativeEvent = event.nativeEvent as KeyboardEvent & { stopImmediatePropagation?: () => void };
    nativeEvent.stopImmediatePropagation?.();
  };

  const submitCommand = (): void => {
    const raw = command.trim();
    setCommand("");

    if (!raw) {
      return;
    }

    pushLine(promptLabel, raw);

    const reply = runTerminalCommand(raw, state);

    if (reply.nextState) {
      setState((prev) => ({ ...prev, ...reply.nextState }));
    }

    if (reply.text === "__CLEAR__") {
      setLines([]);
      return;
    }

    if (reply.text) {
      pushLine(reply.from, reply.text);
    }

    if (reply.hopeMessage) {
      pushLine("H0pe", reply.hopeMessage);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="terminal-overlay">
      <div className="terminal-desktop-bg" />
      <div className="terminal-window">
        <div className="terminal-scanlines" />

        <div className="terminal-titlebar">
          <div className="terminal-title-left">
            <span className="terminal-dot terminal-dot-red" />
            <span className="terminal-dot terminal-dot-yellow" />
            <span className="terminal-dot terminal-dot-cyan" />
            <strong>{title}</strong>
          </div>
          <button
            type="button"
            className="terminal-close-button"
            onClick={() => {
              eventBus.emit("terminal:close", undefined);
            }}
          >
            Disconnect
          </button>
        </div>

        <div className="terminal-main-layout">
          <aside className="terminal-sidebar">
            <div className="terminal-panel-title">filesystem {state.cwd}</div>
            <button
              type="button"
              className="terminal-nav-up"
              onClick={() => {
                const parent = resolvePath(state.cwd, "..");
                setState((prev) => ({ ...prev, cwd: parent }));
              }}
            >
              ..
            </button>

            <div className="terminal-tree">
              {directoryEntries.map((entry) => (
                <button
                  key={entry.absolutePath}
                  type="button"
                  className={`terminal-tree-item ${selectedPath === entry.absolutePath ? "is-active" : ""}`}
                  onClick={() => openPathFromExplorer(entry.absolutePath)}
                >
                  <span>{entry.type === "dir" ? "dir" : "file"}</span>
                  <span>{entry.name}</span>
                </button>
              ))}
            </div>
          </aside>

          <section className="terminal-console-wrap">
            <div className={`terminal-console ${bootFlicker ? "flicker-on" : ""}`}>
              {lines.length === 0 ? (
                <p className="terminal-line terminal-line-muted">Connexion au noeud securise...</p>
              ) : (
                lines.map((line) => (
                  <p
                    key={line.id}
                    className={`terminal-line ${line.from === "H0pe" ? "terminal-line-hope" : ""}`}
                  >
                    <span
                      className={`terminal-line-from ${line.from === "H0pe" ? "terminal-line-from-hope" : ""}`}
                    >
                      {line.from}:
                    </span>{" "}
                    {line.text}
                  </p>
                ))
              )}
            </div>

            <div className="terminal-input-bar">
              <span className="terminal-prompt">{promptLabel}</span>
              <input
                ref={inputRef}
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                onKeyDownCapture={stopKeyPropagation}
                onKeyDown={(event) => {
                  stopKeyPropagation(event);

                  // Explicitly allow spaces while Phaser is blocked from receiving keyboard events.
                  if (event.key === " ") {
                    return;
                  }

                  if (event.key === "Enter") {
                    event.preventDefault();
                    submitCommand();
                  }
                }}
                onKeyUp={stopKeyPropagation}
                onKeyPress={stopKeyPropagation}
                placeholder="help | ls | cd | cat | nmap | ssh | sudo"
                className="terminal-input"
              />
              <button type="button" onClick={submitCommand} className="terminal-send-button">
                run
              </button>
            </div>
          </section>

          <aside className="terminal-preview">
            <div className="terminal-panel-title">preview</div>
            <div className="terminal-preview-content">
              {selectedFileContent ? (
                <>
                  <div className="terminal-preview-path">{selectedPath}</div>
                  <pre>{selectedFileContent}</pre>
                </>
              ) : (
                <div className="terminal-line terminal-line-muted">
                  Selectionne un fichier dans l'arborescence pour voir son contenu.
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
