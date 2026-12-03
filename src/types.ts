/** Options of the inspector plugin. Every key is optional: the defaults fill what is left out. */
export interface InspectorOptions {
  /** Start with the panel open. Default `false`. */
  open?: boolean;
  /** Entities per page: an integer from 1 to the engine's `introspection.maxPageSize`. Default 50. */
  pageSize?: number;
  /** Poll period of the open panel in milliseconds: a finite number of 250 or more. Default 250. */
  pollMs?: number;
}

// Declared here, not in a separate file: the d.ts of every entry reaches `types.ts`,
// so a separate augment file would be an orphan in `dist` and a consumer would not see the key.
declare module "@gwenjs/schema" {
  interface GwenModuleOptions {
    inspector?: InspectorOptions;
  }
}
