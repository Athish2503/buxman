import { dynaura, type ToastOptions, type ToastType } from 'dynaura';

export interface CompatToastOptions extends Partial<Omit<ToastOptions, 'title' | 'id'>> {
  id?: string | number;
  action?: {
    label: string;
    onClick: () => void;
  };
  cancel?: {
    label: string;
    onClick?: () => void;
  };
}

function mapOptions(title: string, opts?: CompatToastOptions): ToastOptions {
  const mapped: ToastOptions = {
    title,
  };

  if (!opts) return mapped;

  if (opts.description !== undefined) mapped.description = opts.description;
  if (opts.duration !== undefined) mapped.duration = opts.duration;
  if (opts.icon !== undefined) mapped.icon = opts.icon;
  if (opts.trailing !== undefined) mapped.trailing = opts.trailing;
  if (opts.avatar !== undefined) mapped.avatar = opts.avatar;
  if (opts.avatarMax !== undefined) mapped.avatarMax = opts.avatarMax;
  if (opts.avatarPosition !== undefined) mapped.avatarPosition = opts.avatarPosition;
  if (opts.onAvatarClick !== undefined) mapped.onAvatarClick = opts.onAvatarClick;
  if (opts.typing !== undefined) mapped.typing = opts.typing;
  if (opts.progress !== undefined) mapped.progress = opts.progress;
  if (opts.confetti !== undefined) mapped.confetti = opts.confetti;
  if (opts.kind !== undefined) mapped.kind = opts.kind;
  if (opts.variant !== undefined) mapped.variant = opts.variant;
  if (opts.queue !== undefined) mapped.queue = opts.queue;
  if (opts.custom !== undefined) mapped.custom = opts.custom;
  if (opts.onClick !== undefined) mapped.onClick = opts.onClick;
  if (opts.className !== undefined) mapped.className = opts.className;
  if (opts.style !== undefined) mapped.style = opts.style;
  if (opts.onShow !== undefined) mapped.onShow = opts.onShow;
  if (opts.onDismiss !== undefined) mapped.onDismiss = opts.onDismiss;
  if (opts.onAutoClose !== undefined) mapped.onAutoClose = opts.onAutoClose;

  if (opts.id !== undefined) {
    mapped.id = String(opts.id);
  }

  if (opts.button) {
    mapped.button = opts.button;
  } else if (opts.action) {
    mapped.button = {
      title: opts.action.label,
      onClick: opts.action.onClick,
    };
  }

  if (opts.secondaryButton) {
    mapped.secondaryButton = opts.secondaryButton;
  } else if (opts.cancel) {
    mapped.secondaryButton = {
      title: opts.cancel.label,
      onClick: opts.cancel.onClick ?? (() => {}),
    };
  }

  return mapped;
}

function show(type: Exclude<ToastType, 'live'>, title: string, opts?: CompatToastOptions): string {
  const payload = mapOptions(title, opts);
  if (opts?.id !== undefined) {
    const idStr = String(opts.id);
    // Update in-place if an island with this id is active, otherwise show with id
    dynaura.update(idStr, { ...payload, type });
    return dynaura[type]({ ...payload, id: idStr });
  }
  return dynaura[type](payload);
}

type ToastFn = {
  (title: string, opts?: CompatToastOptions): string;
  success: (title: string, opts?: CompatToastOptions) => string;
  error: (title: string, opts?: CompatToastOptions) => string;
  info: (title: string, opts?: CompatToastOptions) => string;
  warning: (title: string, opts?: CompatToastOptions) => string;
  loading: (title: string, opts?: CompatToastOptions) => string;
  dismiss: (id?: string | number) => void;
  promise: typeof dynaura.promise;
  live: typeof dynaura.live;
  update: typeof dynaura.update;
  clear: typeof dynaura.clear;
};

export const toast: ToastFn = Object.assign(
  (title: string, opts?: CompatToastOptions) => show('info', title, opts),
  {
    success: (title: string, opts?: CompatToastOptions) => show('success', title, opts),
    error: (title: string, opts?: CompatToastOptions) => show('error', title, opts),
    info: (title: string, opts?: CompatToastOptions) => show('info', title, opts),
    warning: (title: string, opts?: CompatToastOptions) => show('warning', title, opts),
    loading: (title: string, opts?: CompatToastOptions) => show('loading', title, opts),
    dismiss: (id?: string | number) => dynaura.dismiss(id !== undefined ? String(id) : undefined),
    promise: dynaura.promise.bind(dynaura),
    live: dynaura.live.bind(dynaura),
    update: dynaura.update.bind(dynaura),
    clear: dynaura.clear.bind(dynaura),
  }
);

export { dynaura };
