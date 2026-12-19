// Generated from the Bivrotha tracking plan. Do not edit; re-run `bivrotha generate`.

export type Events = {
  /** Order paid */
  checkout_done: {
    order_id: string;
    total?: number;
    items?: Array<string>;
    meta?: {
      src?: string;
      [key: string]: unknown;
    };
  };
  page_view: Record<string, unknown>;
  signup: {
    plan: "free" | "pro";
    seats?: number;
  };
};

declare module "@bivrotha/sdk" {
  interface Register {
    events: Events;
  }
}
