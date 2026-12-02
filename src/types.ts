/** Options of the inspector plugin. Every key is optional: the defaults fill what is left out. */
export interface InspectorOptions {
  /** Start with the panel open. Default `false`. */
  open?: boolean;
  /** Entities per page. Default 50. The bounds are not validated yet: the behaviour PR adds validation. */
  pageSize?: number;
  /** Poll period of the open panel in milliseconds. Default 250. The bound is not validated yet: the behaviour PR adds validation. */
  pollMs?: number;
}

// Declared here, not in a separate file: the d.ts of every entry reaches `types.ts`,
// so a separate augment file would be an orphan in `dist` and a consumer would not see the key.
declare module "@gwenjs/schema" {
  interface GwenModuleOptions {
    inspector?: InspectorOptions;
  }
}
