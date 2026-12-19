import type {
  GwenEngineTime,
  GwenIntrospection,
  GwenIntrospectionRevisions,
  GwenSceneNavigator,
  IGwenLogger,
} from "@gwenjs/schema";
import { GwenInspectorError, InspectorErrorCodes } from "../errors.js";
import { el } from "./dom.js";
import { renderFailure, renderSections, type Reading, type StackReading } from "./view.js";

const STYLE = `
:host { position: fixed; right: 8px; bottom: 8px; z-index: 2147483647; font: 12px/1.4 monospace; color: #eee; }
[data-part="toggle"] { display: block; margin-left: auto; }
[data-part="panel"] { max-height: 60vh; width: 360px; overflow: auto; padding: 8px; background: #111; }
[data-part="panel"][hidden] { display: none; }
h2 { margin: 8px 0 4px; font-size: 13px; }
h3 { margin: 4px 0; font-size: 12px; }
ul { margin: 0; padding-left: 16px; }
`;

const REVISION_KEYS: readonly (keyof GwenIntrospectionRevisions)[] = [
  "frame",
  "scenes",
  "systems",
  "plugins",
  "services",
  "components",
  "hooks",
];

function moved(
  before: GwenIntrospectionRevisions | undefined,
  now: GwenIntrospectionRevisions,
): boolean {
  return before === undefined || REVISION_KEYS.some((key) => before[key] !== now[key]);
}

/** What the panel needs from the plugin. */
export interface PanelHost {
  readonly source: GwenIntrospection;
  readonly logger: IGwenLogger;
  readonly doc: Document;
  readonly open: boolean;
  readonly pageSize: number;
  readonly pollMs: number;
  /** `engine.time`. Read only while the panel is open. */
  readonly time?: GwenEngineTime | undefined;
  /** The `scenes` service, looked up at each read: the scene plugin may come after the inspector. */
  readonly scenes?: () => GwenSceneNavigator | undefined;
}

/** Mounts the panel under `document.body` and returns the function that removes it. Idempotent. */
export function mountPanel(host: PanelHost): () => void {
  const { source, logger, doc, pageSize } = host;
  const root = el(doc, "div", { "data-gwen-inspector": "" });
  const shadow = root.attachShadow({ mode: "open" });
  const toggle = el(
    doc,
    "button",
    { type: "button", "data-part": "toggle", "aria-expanded": "false" },
    "Inspector",
  );
  const body = el(doc, "div", { "data-part": "panel", hidden: "" });
  shadow.append(el(doc, "style", {}, STYLE), toggle, body);

  let isOpen = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let failed = false;
  let offset = 0;
  let seen: GwenIntrospectionRevisions | undefined;
  let seenLive = "";

  /** The scene stack at read time: live scenes with kind and state, the history, the sleeping scenes. */
  const stackNow = (): StackReading | undefined => {
    const scenes = host.scenes?.();
    return scenes === undefined
      ? undefined
      : { entries: scenes.entries, history: scenes.history, sleeping: scenes.sleeping };
  };

  /** Time and stack as one string: they can change with no frame (a hold, `timeScale`, a navigation). */
  const live = (): string => {
    const time = host.time;
    const stack = stackNow();
    return [
      ...(time === undefined
        ? []
        : [time.simulationPaused, ...time.simulationHoldReasons, time.timeScale]),
      ...(stack === undefined
        ? []
        : [
            ...stack.entries.map((e) => `${e.name}:${e.kind}:${e.state}`),
            ...stack.history,
            ...stack.sleeping,
          ]),
    ].join("\0");
  };

  const stopTimer = (): void => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };

  const fail = (cause: unknown): void => {
    failed = true;
    stopTimer();
    const detail = cause instanceof Error ? cause.message : String(cause);
    const error = new GwenInspectorError(
      InspectorErrorCodes.READ_FAILED,
      `The inspector could not read the engine: ${detail}`,
      { composable: "InspectorPlugin", cause },
    );
    body.replaceChildren(renderFailure(doc, error.message));
    logger.error(error.message, { code: error.code });
  };

  const read = (): Reading => {
    let page = source.entities({ offset, limit: pageSize });
    if (page.available && page.listed > 0 && offset >= page.listed) {
      offset = Math.floor((page.listed - 1) / pageSize) * pageSize;
      page = source.entities({ offset, limit: pageSize });
    }
    const time = host.time;
    return {
      snapshot: source.snapshot(),
      page,
      hooks: source.hooks(),
      offset,
      pageSize,
      time:
        time === undefined
          ? undefined
          : {
              held: time.simulationPaused,
              reasons: [...time.simulationHoldReasons],
              timeScale: time.timeScale,
            },
      stack: stackNow(),
    };
  };

  const tick = (force: boolean): void => {
    if (failed || !isOpen) return;
    try {
      const revisions = source.revisions();
      const now = live();
      if (!force && !moved(seen, revisions) && now === seenLive) return;
      seen = revisions;
      seenLive = now;
      body.replaceChildren(...renderSections(doc, read()));
    } catch (cause) {
      fail(cause);
    }
  };

  const setOpen = (value: boolean): void => {
    isOpen = value;
    toggle.setAttribute("aria-expanded", String(value));
    if (value) body.removeAttribute("hidden");
    else body.setAttribute("hidden", "");
    stopTimer();
    if (value && !failed) {
      tick(true);
      if (!failed) timer = setInterval(() => tick(false), host.pollMs);
    }
  };

  toggle.addEventListener("click", () => setOpen(!isOpen));
  body.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const part = target.closest("[data-part]")?.getAttribute("data-part");
    if (part !== "prev" && part !== "next") return;
    offset = Math.max(0, offset + (part === "next" ? pageSize : -pageSize));
    tick(true);
  });

  (doc.body ?? doc.documentElement).append(root);
  if (host.open) setOpen(true);

  return () => {
    stopTimer();
    isOpen = false;
    root.remove();
  };
}
