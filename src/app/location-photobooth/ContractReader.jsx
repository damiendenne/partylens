"use client";

import { useEffect, useRef, useState } from "react";

const control = "rounded-lg border border-[#D080A0] px-3 py-2 text-sm font-bold disabled:opacity-50";

export default function ContractReader({ pdf }) {
  const canvas = useRef(null);
  const [page, setPage] = useState(pdf.signature ? pdf.pages : 1);
  const [zoom, setZoom] = useState(100);
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(false);
  const [painted, setPainted] = useState(0);

  useEffect(() => {
    let task, stopped = false;
    async function open() {
      const library = await import("pdfjs-dist/legacy/build/pdf.min.mjs");
      if (stopped) return;
      library.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      task = library.getDocument({data: await pdf.blob.arrayBuffer(), useSystemFonts: true});
      if (stopped) return task.destroy();
      const file = await task.promise;
      if (!stopped) setDoc(file);
    }
    open().catch(err => { if (!stopped) { console.warn("Aperçu PDF", err.message); setError(true); } });
    return () => { stopped = true; task?.destroy(); };
  }, [pdf]);

  useEffect(() => {
    if (!doc) return;
    let stopped = false, drawing;
    async function paint() {
      const sheet = await doc.getPage(page);
      if (stopped) return;
      const view = sheet.getViewport({scale: 2.4});
      const surface = canvas.current;
      surface.width = Math.ceil(view.width);
      surface.height = Math.ceil(view.height);
      drawing = sheet.render({canvasContext: surface.getContext("2d"), viewport: view});
      await drawing.promise;
      if (!stopped) {
        surface.parentElement.scrollTo(0,0);
        setPainted(page);
      }
    }
    paint().catch(err => { if (!stopped) { console.warn("Aperçu PDF", err.message); setError(true); } });
    return () => { stopped = true; drawing?.cancel(); };
  }, [doc,page]);

  if (error) return <p role="alert">L’aperçu est indisponible sur cet appareil. Ouvre le PDF en plein écran ou utilise la version texte ci-dessous.</p>;
  return <div className="overflow-hidden rounded-xl border border-white/15 bg-black/20">
    <div className="flex flex-wrap items-center justify-center gap-2 p-2">
      <button type="button" className={control} disabled={page===1} onClick={()=>setPage(page-1)}>Précédente</button>
      <span aria-live="polite" className="text-sm">Page {page} / {pdf.pages}</span>
      <button type="button" className={control} disabled={page===pdf.pages} onClick={()=>setPage(page+1)}>Suivante</button>
      <button type="button" className={control} onClick={()=>setPage(page===pdf.pages ? 1 : pdf.pages)}>{page===pdf.pages ? "Début du contrat" : "Voir les signatures"}</button>
      <button type="button" aria-label="Réduire" className={control} disabled={zoom<=100} onClick={()=>setZoom(zoom-50)}>−</button>
      <span className="text-sm">{zoom} %</span>
      <button type="button" aria-label="Agrandir" className={control} disabled={zoom>=300} onClick={()=>setZoom(zoom+50)}>+</button>
    </div>
    {painted!==page && <p role="status" className="text-center">Chargement de la page…</p>}
    <div tabIndex={0} className="max-h-[72vh] overflow-auto">
      <canvas ref={canvas} aria-label={"Page " + page + " du contrat"} style={{width:zoom+"%",maxWidth:"none",height:"auto",display:"block",visibility:painted===page?"visible":"hidden"}} />
    </div>
  </div>;
}
