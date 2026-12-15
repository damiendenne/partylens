const DIALOG_EVENT = "partylens:dialog";

function dispatchDialog(detail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(DIALOG_EVENT, { detail }));
}

export function showAlert(message) {
  dispatchDialog({ kind: "alert", message: String(message ?? "") });
}

export function showConfirm(message, options = {}) {
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    dispatchDialog({ kind: "confirm", message: String(message ?? ""), options, resolve });
  });
}

export { DIALOG_EVENT };
