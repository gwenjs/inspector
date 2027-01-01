import { definePlugin } from "@gwenjs/kit/plugin";
import { GWEN_INTROSPECTION_VERSION, type GwenConfigIssue } from "@gwenjs/schema";
import { GwenInspectorError, InspectorErrorCodes } from "./errors.js";
import { listSource } from "./handle.js";
import { mountPanel } from "./panel/panel.js";
import type { InspectorOptions } from "./types.js";

const OWNER = "@gwenjs/inspector";
const MIN_POLL_MS = 250;
const DEFAULTS: Required<InspectorOptions> = { open: false, pageSize: 50, pollMs: 250 };

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";
  return `${typeof value} ${String(value)}`;
}

function validate(options: Readonly<Required<InspectorOptions>>): readonly GwenConfigIssue[] {
  const issues: GwenConfigIssue[] = [];
  const { open, pageSize, pollMs }: { open: unknown; pageSize: unknown; pollMs: unknown } = options;
  if (typeof open !== "boolean") {
    issues.push({ path: "open", expected: "a boolean", received: describe(open), owner: OWNER });
  }
  if (typeof pageSize !== "number" || !Number.isSafeInteger(pageSize) || pageSize < 1) {
    issues.push({
      path: "pageSize",
      expected: "an integer of 1 or more",
      received: describe(pageSize),
      owner: OWNER,
    });
  }
  if (typeof pollMs !== "number" || !Number.isFinite(pollMs) || pollMs < MIN_POLL_MS) {
    issues.push({
      path: "pollMs",
      expected: `a number of ${MIN_POLL_MS} or more`,
      received: describe(pollMs),
      owner: OWNER,
    });
  }
  return issues;
}

/** Reads the `introspection` service of a development engine. Rejects in production: the service is absent. */
export const InspectorPlugin = definePlugin(
  { provides: [], options: { defaults: DEFAULTS, validate } },
  (options) => {
    let unlist: (() => void) | undefined;
    let unmount: (() => void) | undefined;
    return {
      name: OWNER,
      requires: { services: ["introspection"], optional: ["screenService"] },
      setup(engine) {
        const source = engine.inject("introspection");
        if (source.version !== GWEN_INTROSPECTION_VERSION) {
          throw new GwenInspectorError(
            InspectorErrorCodes.CONTRACT_VERSION_MISMATCH,
            `Introspection contract version ${source.version} is not version ${GWEN_INTROSPECTION_VERSION}, which @gwenjs/inspector reads.`,
            { composable: "InspectorPlugin" },
          );
        }
        if (options.pageSize > source.limits.maxPageSize) {
          throw new GwenInspectorError(
            InspectorErrorCodes.PAGE_SIZE_EXCEEDS_PROVIDER,
            `Inspector pageSize ${options.pageSize} is larger than the engine's introspection maxPageSize ${source.limits.maxPageSize}.`,
            { composable: "InspectorPlugin" },
          );
        }
        if (typeof document !== "undefined") {
          unmount = mountPanel({
            source,
            logger: engine.logger.child(OWNER),
            doc: document,
            open: options.open,
            pageSize: options.pageSize,
            pollMs: options.pollMs,
            time: engine.time,
            scenes: () => engine.tryInject("scenes"),
          });
        }
        unlist = listSource(source);
      },
      teardown() {
        unmount?.();
        unmount = undefined;
        unlist?.();
        unlist = undefined;
      },
    };
  },
);
