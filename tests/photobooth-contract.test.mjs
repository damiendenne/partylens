import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { clauses, approved, signingData } from "../src/app/location-photobooth/contract.mjs";
import { legalTexts } from "../src/app/location-photobooth/legalTexts.mjs";
import { hasSignature } from "../src/lib/contractSignature.mjs";
import { sendContractMail, verifyContractSmtp } from "../src/lib/contractMail.mjs";

const order = { form: { deliveryTime:"10:00", pickupTime:"10:00", depositPaymentMethod:"cheque" }, minutes:30, deliveryFee:15, rentalTotal:174, total:174 };

test("vérification OVH sans envoi et sans fuite des identifiants", async () => {
  const env = {OVH_IMAP_USER:" contact@partylens.fr ",OVH_IMAP_PASSWORD:"test mot de passe\r\n"};
  const transport = ({auth}) => ({
    verify: async () => auth.user === "contact@partylens.fr" && auth.pass === "test mot de passe",
  });
  assert.equal(await verifyContractSmtp(env,transport),"ok");
  assert.equal(await verifyContractSmtp({...env, OVH_SMTP_USER:"smtp@partylens.fr"},transport),"missing");
  assert.equal(await verifyContractSmtp({},transport),"missing");
  for (const [result, code] of [["auth","EAUTH"],["unavailable","ETIMEDOUT"]]) {
    const failure = () => ({verify:async()=>{throw Object.assign(new Error("secret"),{code});}});
    assert.equal(await verifyContractSmtp(env,failure),result);
  }
});

test("refus Resend 401 et OVH 535 ne valident pas l’envoi", async () => {
  const env = {RESEND_API_KEY:"test",OVH_IMAP_USER:"contact@partylens.fr",OVH_IMAP_PASSWORD:"test"};
  class Refused { emails = {send:async()=>({error:{name:"validation_error",statusCode:401}})}; }
  const smtp = () => ({sendMail:async()=>{throw Object.assign(new Error(),{code:"EAUTH",responseCode:535});}});
  assert.equal(await sendContractMail("test@example.org","123456",env,smtp,Refused),null);
});

test("les 15 clauses ont chacune leurs textes de loi", () => {
  const sections = clauses(order);
  assert.equal(sections.length, 15);
  assert.equal(new Set(sections.flatMap(s=>s[2])).size, 26);
  for (const [,body,ids] of sections) {
    assert.ok(ids.length);
    assert.doesNotMatch(body, /vidéoprojecteur|impressions différées|undefined/i);
    for (const id of ids) {
      assert.ok(legalTexts[id].body.join(" ").length > 50);
      assert.match(legalTexts[id].url, /^https:/);
    }
  }
});

test("seuls les suppléments retenus figurent au contrat", () => {
  const body = form => clauses({...order, form:{...order.form,...form}})[4][1];
  assert.match(body({projector:true}), /Vidéoprojecteur PartyLens \(\+50 €/);
  assert.doesNotMatch(body({projector:true}), /Impressions/);
  assert.match(body({printsQuantity:200}), /200 photos \(\+40 €/);
  assert.doesNotMatch(body({printsQuantity:200}), /Vidéoprojecteur/);
});

test("mention, tracé non vide et liaison aux données de réservation", () => {
  const data = new Uint8Array(900*360*4);
  const png = () => "data:image/png;base64," + Buffer.from(encode({width:900,height:360,channels:4,data})).toString("base64");
  assert.equal(hasSignature(png()),false);
  assert.equal(hasSignature("data:image/png;base64,xxx"),false);
  for(let i=100;i<160;i++) data[4*i+3]=255;
  assert.equal(hasSignature(png()),true);
  assert.equal(approved(" Lu et approuvé "),true);
  assert.equal(approved("ok"),false);
  const input = {...order.form, contractSignature:png()};
  assert.notEqual(signingData(input),signingData({...input,projector:true}));
  assert.notEqual(signingData(input),signingData({...input,contractSignature:""}));
});

test("envoi simulé et bascule OVH sans faux succès", async () => {
  const address = "client@example.org";
  const env = {RESEND_API_KEY:"test",OVH_IMAP_USER:"contact@partylens.fr",OVH_IMAP_PASSWORD:"test"};
  class Off { emails = {send:async()=>({error:{name:"suspended_api_key",statusCode:403}})}; }
  class On { emails = {send:async()=>({data:{id:"ok"}})}; }
  let calls = 0;
  const smtp = () => ({sendMail:async message=>{calls++;assert.match(message.text,/123456/);return {accepted:message.to};}});
  assert.equal(await sendContractMail(address,"123456",env,smtp,On),"resend");
  assert.equal(calls,0);
  assert.equal(await sendContractMail(address,"123456",env,smtp,Off),"ovh");
  assert.equal(calls,1);
  assert.equal(await sendContractMail(address,"123456",env,()=>({sendMail:async()=>({accepted:[]})}),Off),null);
  assert.equal(await sendContractMail(address,"123456",{}),null);
});
