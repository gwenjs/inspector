import { GwenError } from "@gwenjs/schema";

/** Error codes of the inspector plugin. */
export const InspectorErrorCodes = {
  CONTRACT_VERSION_MISMATCH: "INSPECTOR:CONTRACT_VERSION_MISMATCH",
  PAGE_SIZE_EXCEEDS_PROVIDER: "INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER",
  READ_FAILED: "INSPECTOR:READ_FAILED",
} as const;

export type InspectorErrorCode = (typeof InspectorErrorCodes)[keyof typeof InspectorErrorCodes];

const HINTS: Record<InspectorErrorCode, string> = {
  "INSPECTOR:CONTRACT_VERSION_MISMATCH":
    "Install the @gwenjs/inspector release that reads the introspection contract version of your engine.",
  "INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER":
    "Pass a pageSize of at most the engine's introspection.maxPageSize, or raise that option.",
  "INSPECTOR:READ_FAILED":
    "The engine threw while the inspector read it. Reload the page once the cause is fixed.",
};

/** Error of `@gwenjs/inspector`. Its `code` starts with `INSPECTOR:`. */
export class GwenInspectorError extends GwenError {
  static readonly docsBase = "https://gwenjs.github.io/inspector";

  constructor(
    code: InspectorErrorCode,
    what: string,
    options: { composable?: string; cause?: unknown } = {},
  ) {
    super(code, what, {
      ...(options.composable !== undefined ? { composable: options.composable } : {}),
      ...(options.cause !== undefined ? { cause: options.cause } : {}),
      hint: __GWEN_DEV__ ? HINTS[code] : undefined,
    });
    this.name = "GwenInspectorError";
  }
}
