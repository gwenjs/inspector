/**
 * Options of the inspector plugin. Every key is optional: the defaults fill what is left out.
 * In `gwen.config.ts` they are the argument of the module call: `modules: [inspector({ open: true })]`.
 */
export interface InspectorOptions {
  /** Start with the panel open. Default `false`. */
  open?: boolean;
  /** Entities per page: an integer from 1 to the engine's `introspection.maxPageSize`. Default 50. */
  pageSize?: number;
  /** Poll period of the open panel in milliseconds: a finite number of 250 or more. Default 250. */
  pollMs?: number;
}
