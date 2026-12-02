export interface ActionState {
  ok?: boolean;
  error?: string;
  success?: string;
  info?: string;
  fieldErrors?: Record<string, string>;
  redirectTo?: string;
  data?: Record<string, unknown>;
}

export const emptyState: ActionState = {};
