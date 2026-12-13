"use client";

import { useEffect, useRef, useState } from "react";
import ContractReader from "./ContractReader";
import { approved, clauses, parisDate } from "./contract.mjs";
import { legalTexts } from "./legalTexts.mjs";
import { buildContractPdf } from "./contractPdf.mjs";
import { auth } from "@/lib/firebase";

const field = "mt-2 block w-full min-w-0 rounded-xl border border-white/15 bg-white/[0.06] p-3 text-base";
const button = "rounded-xl border border-[#D080A0] px-4 py-3 text-sm font-bold disabled:opacity-50";
const primary = button + " bg-[#D080A0] text-white";
const blank = { code: "", challengeId: "", token: "", verifiedAt: "" };

async function submit(path, body, authorizationToken = "") {
  const res = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...(authorizationToken ? { Authorization: `Bearer ${authorizationToken}` } : {}) },
    body: JSON.stringify(body),
  });
  const result = await res.json().catch(() => null);
  if (!result || !res.ok || result.error) {
    throw new Error(result?.error || `Service indisponible (${res.status}). Réessaie dans quelques instants.`);
  }
  return result;
}

function asset(src, width) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round(width * image.height / image.width);
      canvas.getContext("2d").drawImage(image, 0, 0, width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => reject(new Error("Impossible de charger le logo ou la signature du loueur."));
    image.src = src;
  });
}

function SignaturePad({ value, onChange, locked }) {
  const canvas = useRef(null);
  const stroke = useRef(null);
  const position = (event) => {
    const el = canvas.current;
    const rect = el.getBoundingClientRect();
    return [(event.clientX - rect.left) * el.width / rect.width, (event.clientY - rect.top) * el.height / rect.height];
  };
  function start(event) {
    if (locked || !event.isPrimary || event.button !== 0) return;
    canvas.current.setPointerCapture(event.pointerId);
    stroke.current = { id: event.pointerId, point: position(event), moved: false };
  }
  function draw(event) {
    const line = stroke.current;
    if (!line || line.id !== event.pointerId) return;
    const point = position(event);
    if (Math.hypot(point[0]-line.point[0], point[1]-line.point[1]) < 2) return;
    const ctx = canvas.current.getContext("2d");
    ctx.beginPath();
    ctx.strokeStyle = "#25172c";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.moveTo(...line.point);
    ctx.lineTo(...point);
    ctx.stroke();
    line.moved = true;
    line.point = point;
  }
  function finish(event) {
    if (stroke.current?.id !== event.pointerId) return;
    if (stroke.current.moved) onChange(canvas.current.toDataURL("image/png"));
    stroke.current = null;
  }
  return <div className="mt-5">
    <h3 className="font-bold" id="tenant-pad">Signature du locataire</h3>
    <p className="mb-3 text-sm">Signe dans le cadre blanc avec ton doigt, un stylet ou la souris.</p>
    <canvas ref={canvas} aria-labelledby="tenant-pad" width={900} height={360}
      onPointerDown={start} onPointerMove={draw} onPointerUp={finish}
      onPointerCancel={finish} onLostPointerCapture={finish}
      style={{ backgroundColor: "#fff", touchAction: "none" }}
      className="block aspect-[5/2] w-full cursor-crosshair rounded-xl" />
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>{value ? "Tracé ajouté au contrat" : "Signature à compléter"}</span>
      <button type="button" className={button} disabled={locked || !value} onClick={() => {
        canvas.current.getContext("2d").clearRect(0, 0, 900, 360);
        onChange("");
      }}>Effacer la signature</button>
    </div>
  </div>;
}

export default function RentalContract({ order, back }) {
  const { date, form, total, minutes, distanceMeters } = order;
  const [preparedAt] = useState(() => Date.now());
  const [typedName, setTypedName] = useState("");
  const [approvalText, setApprovalText] = useState("");
  const [signature, setSignature] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [proof, setProof] = useState(blank);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [assets, setAssets] = useState(null);
  const [pdf, setPdf] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const frame = useRef(null);
  const signer = useRef(null);
  const validApproval = approved(approvalText);
  const signed = Boolean(signature && typedName.trim() && validApproval && accepted);
  const locked = Boolean(busy || proof.token);

  useEffect(() => {
    let cancelled = false;
    Promise.all([asset("/logo-partylens.png", 180), asset("/signature-damien.png", 603)])
      .then(([logo, owner]) => { if (!cancelled) setAssets({logo, owner}); })
      .catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [retry]);

  useEffect(() => {
    if (!assets) return;
    let url;
    const timer = setTimeout(() => {
      try {
        const document = buildContractPdf(order, {
          typedName: typedName.trim(), approvalText: validApproval ? approvalText.trim().replace(/\s+/g," ") : "",
          signature, preparedAt, verifiedAt: proof.verifiedAt,
        }, assets);
        const blob = document.output("blob");
        url = URL.createObjectURL(blob);
        setPdf({url, blob, pages: document.getNumberOfPages(), signature, typedName, approvalText, verifiedAt: proof.verifiedAt});
      } catch {
        setError("Impossible de créer le PDF. Réessaie avant de continuer.");
      }
    }, 250);
    return () => { clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [order, assets, typedName, approvalText, validApproval, signature, preparedAt, proof.verifiedAt]);
  const ready = pdf && !error && pdf.signature === signature && pdf.typedName === typedName &&
    pdf.approvalText === approvalText && pdf.verifiedAt === proof.verifiedAt;
  const payload = {
    ...form, date, routeMinutes: minutes, distanceMeters, contractName: typedName.trim(),
    contractApproval: approvalText.trim(), contractAccepted: accepted, contractSignature: signature,
  };
  async function action(kind) {
    if (busy) return;
    setBusy(kind);
    setMessage("");
    try {
      if (kind === "pay") {
        if (!signed || !ready || !proof.token) throw new Error("Termine la signature et la validation par code.");
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) throw new Error("Reconnecte-toi à ton compte PartyLens avant le paiement.");
        const data = await submit("/api/checkout", { ...payload, purchaseType: "photobooth_rental", contractToken: proof.token }, idToken);
        if (!data.url) throw new Error("Lien de paiement indisponible.");
        window.location.assign(data.url);
        return;
      }
      const result = await submit("/api/photobooth-contract-code", kind === "send"
        ? { action: kind, email: form.email }
        : { ...payload, action: kind, challengeId: proof.challengeId, code: proof.code });
      if (kind === "send" && result.challengeId) {
        setProof({ ...blank, challengeId: result.challengeId });
        setMessage("Code envoyé. Il est valable 15 minutes. Vérifie aussi les courriers indésirables.");
      } else if (kind === "verify" && result.contractToken && result.verifiedAt) {
        setProof({ ...blank, token: result.contractToken, verifiedAt: result.verifiedAt });
        setMessage("Code validé. Tu peux conserver ton exemplaire signé avant de payer.");
      } else throw new Error("Validation impossible. Réessaie dans quelques instants.");
    } catch (e) { setMessage(e.message); }
    finally { setBusy(""); }
  }

  function print() {
    try {
      if (!navigator.pdfViewerEnabled) return window.open(pdf.url, "_blank", "noopener,noreferrer");
      frame.current.contentWindow.focus();
      frame.current.contentWindow.print();
    } catch { window.open(pdf.url, "_blank", "noopener,noreferrer"); }
  }

  return <article className="rounded-3xl border border-white/15 bg-white/[0.04] p-4 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="text-sm font-bold uppercase tracking-widest text-[#f0a0c0]">Étape 5</p>
        <h2 className="mt-1 text-2xl font-black">Contrat de location photobooth</h2>
      </div>
      <button type="button" className={primary} onClick={() => signer.current.scrollIntoView({block:"start"})}>Signer le contrat</button>
    </div>
    <p className="mt-3">Lis les 15 articles puis signe dans le cadre blanc sous le PDF. Les deux signatures figurent sur la dernière page.</p>
    <div className="my-4 flex flex-wrap items-center gap-3">
      {ready && <>
        <a className={button} href={pdf.url} download={`Contrat-PartyLens-${date}.pdf`}>Télécharger le PDF</a>
        <button type="button" className={button} onClick={print}>Imprimer</button>
        <a className={button} href={pdf.url} target="_blank" rel="noreferrer">Ouvrir en plein écran</a>
        <span className="text-sm">{pdf.pages} pages</span>
      </>}
      {!ready && !error && <span role="status">Préparation du PDF…</span>}
      {error && <div role="alert">{error} <button className={button} onClick={() => {setError(""); setRetry(r=>r+1);}}>Réessayer</button></div>}
    </div>
    {pdf && !error && <>
      <ContractReader key={pdf.url} pdf={pdf} />
      <iframe ref={frame} title="Impression du contrat" src={pdf.url} aria-hidden="true" tabIndex={-1}
        style={{position:"absolute",width:1,height:1,border:0,opacity:0,pointerEvents:"none"}} />
    </>}
    <details className="my-4">
      <summary className="cursor-pointer text-sm font-bold">Lire les clauses en texte si le PDF ne s’affiche pas</summary>
      <p className="mt-4 break-words">{form.name} · {form.email} · {form.phone} · {form.address} · {date.split("-").reverse().join("/")}</p>
      {clauses(order).map(([title, body, ids], i) => <section key={title} className="mt-5">
        <h3 className="font-bold">Article {i+1} - {title}</h3><p>{body}</p>
        {ids.map(id => <div key={id} className="my-3 border-l-2 border-[#D080A0] pl-3">
          <a href={legalTexts[id].url} target="_blank" rel="noreferrer" className="underline">{legalTexts[id].title}</a>
          {legalTexts[id].body.map((p,j)=><p key={j} className="mt-1">{p}</p>)}
        </div>)}
      </section>)}
    </details>
    <section ref={signer} className="scroll-mt-6 border-t border-white/15 pt-5">
      <h2 className="text-xl font-black">Signer le contrat</h2>
      <p className="mt-1 text-sm">PartyLens France · Damien Denne · Lu et approuvé le {parisDate(proof.verifiedAt || preparedAt)} · Signature du loueur en dernière page</p>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <label className="block font-semibold">Nom et prénom du signataire
            <input className={field} disabled={locked} maxLength={120} value={typedName} onChange={e=>setTypedName(e.target.value)} />
          </label>
          <label className="mt-4 block font-semibold">Recopie « Lu et approuvé »
            <input className={field} disabled={locked} maxLength={60} autoComplete="off" value={approvalText} onChange={e=>setApprovalText(e.target.value)} />
          </label>
          {approvalText && !validApproval && <p className="mt-2 text-sm">La mention doit être « Lu et approuvé ».</p>}
          <SignaturePad value={signature} onChange={setSignature} locked={locked} />
        </div>
        <div className="min-w-0">
          <label className="flex items-start gap-3">
            <input className="mt-1 size-5 shrink-0" type="checkbox" checked={accepted} disabled={locked} onChange={e=>setAccepted(e.target.checked)} />
            <span>J’accepte le contrat de location, les <a className="underline" target="_blank" href="/cgu">CGU</a>, les <a className="underline" target="_blank" href="/cgv">CGV</a> et les <a className="underline" target="_blank" href="/mentions-legales">mentions légales</a> de PartyLens.</span>
          </label>
          <h3 className="mt-6 font-bold">Validation par e-mail</h3>
          <p className="mt-1 break-words">{form.email}</p>
          {!proof.token && <div className="mt-4 flex flex-wrap items-end gap-3">
            {proof.challengeId && <label className="w-full">Code à 6 chiffres
              <input className={field} autoComplete="one-time-code" inputMode="numeric" maxLength={6} disabled={locked} value={proof.code}
                onChange={e=>setProof({...proof,code:e.target.value.replace(/\D/g,"")})} />
            </label>}
            <button type="button" disabled={locked} className={button} onClick={()=>action("send")}>
              {busy==="send" ? "Envoi…" : proof.challengeId ? "Renvoyer le code" : "Recevoir le code"}
            </button>
            {proof.challengeId && <button type="button" className={primary} disabled={locked || proof.code.length!==6 || !signed || !ready}
              onClick={()=>action("verify")}>{busy==="verify" ? "Vérification…" : "Valider le code"}</button>}
          </div>}
          {!signed && <p className="mt-4 text-sm">Pour valider le code, complète ton nom, la mention, le tracé et la case d’acceptation.</p>}
          {message && <p role="status" className="mt-4 rounded-xl border border-[#D080A0]/50 p-4">{message}</p>}
          {proof.token && <button type="button" disabled={!!busy} className="mt-4 underline" onClick={()=>{setProof(blank);setMessage("");}}>Modifier ou demander un nouveau code</button>}
          {proof.token && ready && <a className="mt-5 block font-bold underline" href={pdf.url} download={`Contrat-PartyLens-${date}.pdf`}>Télécharger mon contrat signé</a>}
          <button type="button" onClick={()=>action("pay")} disabled={!!busy || !proof.token || !signed || !ready}
            className={primary + " mt-6 w-full"}>{busy==="pay" ? "Préparation…" : `Continuer vers le paiement de ${total} €`}</button>
          <button type="button" disabled={!!busy} className="mt-5 text-sm underline" onClick={back}>Modifier mes coordonnées ou mes options et recommencer la signature</button>
        </div>
      </div>
    </section>
  </article>;
}
