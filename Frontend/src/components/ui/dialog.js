// Site-styled replacements for window.confirm / window.alert / window.prompt.
// <DialogHost /> (mounted once in App) shows them. When no host is mounted
// (e.g. a component rendered alone in a test), the browser's own dialog is used.
let show = null;

export const registerDialogHost = (fn) => {
  show = fn;
  return () => {
    if (show === fn) show = null;
  };
};

const normalise = (options) => (typeof options === "string" ? { message: options } : options);

// Resolves true / false.
export const confirmDialog = (options) => {
  const config = normalise(options);
  if (!show) return Promise.resolve(window.confirm(config.message));
  return show({ kind: "confirm", ...config });
};

// Resolves once the person closes it.
export const alertDialog = (options) => {
  const config = normalise(options);
  if (!show) {
    window.alert(config.message);
    return Promise.resolve();
  }
  return show({ kind: "alert", ...config });
};

// Resolves the typed text, or null when cancelled.
export const promptDialog = (options) => {
  const config = normalise(options);
  if (!show) return Promise.resolve(window.prompt(config.message, config.defaultValue ?? ""));
  return show({ kind: "prompt", ...config });
};
