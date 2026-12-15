"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Info, ShieldAlert, X } from "lucide-react";
import { DIALOG_EVENT } from "@/lib/dialogs";

export default function DialogLayer({ darkMode }) {
  const [dialogs, setDialogs] = useState([]);
  const dialog = dialogs[0];
  const isConfirm = dialog?.kind === "confirm";
  const isDestructive = isConfirm && /supprimer|refuser|clôturer|annuler|déconnecter|remboursement/i.test(dialog.message);

  useEffect(() => {
    const handleDialog = (event) => {
      setDialogs((current) => [...current, event.detail]);
    };
    const originalAlert = window.alert;
    window.addEventListener(DIALOG_EVENT, handleDialog);
    window.alert = (message) => {
      window.dispatchEvent(new CustomEvent(DIALOG_EVENT, {
        detail: { kind: "alert", message: String(message ?? "") },
      }));
    };
    return () => {
      window.removeEventListener(DIALOG_EVENT, handleDialog);
      window.alert = originalAlert;
    };
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isConfirm) close(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // The active dialog changes when the queue advances.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog, isConfirm]);

  const close = (result) => {
    dialog?.resolve?.(result);
    setDialogs((current) => current.slice(1));
  };

  if (!dialog) return null;

  const Icon = isConfirm ? (isDestructive ? ShieldAlert : Info) : AlertCircle;
  const title = dialog.options?.title || (isConfirm ? "Confirmer l’action" : "Information");

  return (
    <div
      className="fixed inset-0 z-[20000] flex items-center justify-center bg-[#08050c]/65 p-4 backdrop-blur-sm animate-in fade-in duration-150"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isConfirm) close(true);
      }}
    >
      <section
        aria-labelledby="partylens-dialog-title"
        aria-describedby="partylens-dialog-message"
        aria-modal="true"
        role={isConfirm ? "alertdialog" : "dialog"}
        className={`w-full max-w-md overflow-hidden rounded-[26px] border shadow-[0_24px_90px_rgba(0,0,0,.4)] animate-in zoom-in-95 duration-150 ${
          darkMode
            ? "border-[#D080A0]/35 bg-[#170f1c] text-white"
            : "border-[#e8cbd8] bg-white text-[#2c1a28]"
        }`}
      >
        <div className={`flex items-start gap-4 px-6 pb-4 pt-6 ${darkMode ? "" : ""}`}>
          <div className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
            isDestructive ? "bg-red-500/12 text-red-400" : "bg-[#D080A0]/15 text-[#D080A0]"
          }`}>
            {isConfirm ? <Icon size={22} /> : <Info size={22} />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="partylens-dialog-title" className="text-lg font-black tracking-tight">{title}</h2>
            <p id="partylens-dialog-message" className={`mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-6 ${darkMode ? "text-white/75" : "text-[#5d4857]"}`}>
              {dialog.message}
            </p>
          </div>
          {!isConfirm && (
            <button type="button" onClick={() => close(true)} aria-label="Fermer" className={`rounded-full p-1 transition hover:bg-black/10 ${darkMode ? "text-white/60" : "text-[#765d6d]"}`}>
              <X size={19} />
            </button>
          )}
        </div>
        <div className={`flex justify-end gap-3 px-6 pb-6 pt-2 ${isConfirm ? "" : ""}`}>
          {isConfirm && (
            <button type="button" autoFocus onClick={() => close(false)} className={`min-h-11 rounded-xl border px-5 text-sm font-bold transition hover:bg-black/5 ${darkMode ? "border-white/15 text-white/75" : "border-[#e6d6df] text-[#6b5665]"}`}>
              Annuler
            </button>
          )}
          <button
            type="button"
            autoFocus={!isConfirm}
            onClick={() => close(isConfirm)}
            className={`min-h-11 rounded-xl px-5 text-sm font-black text-white shadow-lg transition hover:brightness-105 ${isDestructive ? "bg-red-500" : "bg-[#D080A0]"}`}
          >
            {isConfirm ? (dialog.options?.confirmLabel || "Confirmer") : "Compris"}
          </button>
        </div>
      </section>
    </div>
  );
}
