import { CONFIG as C } from "./config.js";

const $ = id => document.getElementById(id);
let session = null, busy = false, previewURL = null, previewName = "", previewKey = "";
let fileRows = [];
const log = (message) => {
  const box = $("log");
  box.textContent += "\n" + new Date().toLocaleTimeString("fr-FR") + " — " + message;
  box.scrollTop = box.scrollHeight;
};
const indicator = (prefix, state, message) => {
  $(prefix+"Dot").className = "dot " + state;
  $(prefix+"State").textContent = message;
};
const setBusy = (on) => {
  busy = on;
  document.querySelectorAll("button,input").forEach(el => {if (el.id !== "copyLog") el.disabled = on;});
  $("upload").disabled = on || !$("photo").files.length;
};
const guarded = async (label, fn, onFail) => {
  if (busy) return;
  setBusy(true);
  try { await fn(); }
  catch(e) { log(label + " : " + (e instanceof Error ? e.message : "échec inconnu")); if (onFail) onFail(); }
  finally { setBusy(false); }
};
const headers = (authenticated = true) => ({
  apikey: C.publishableKey,
  ...(authenticated && session ? {Authorization:"Bearer "+session.access_token} : {})
});
async function parseResponse(res) {
  let data;
  try { data = await res.json(); } catch { data = null; }
  return data;
}
async function edge(action, params = {}, authenticated = true) {
  if (authenticated && !session) throw new Error("Connecte-toi d'abord.");
  const res = await fetch(C.url+"/functions/v1/"+C.functionName, {
    method:"POST", headers:{...headers(authenticated),"Content-Type":"application/json"},
    body:JSON.stringify({action,...params}), cache:"no-store"
  });
  const result = await parseResponse(res);
  if (!res.ok) {
    // Seuls nos codes courts et le statut HTTP sont journalisés, jamais la réponse brute.
    const code = typeof result?.code === "string" && /^[A-Z0-9_]{1,60}$/.test(result.code) ? " ("+result.code+")" : "";
    const error = new Error("HTTP "+res.status+code);
    error.status = res.status;
    throw error;
  }
  if (!result?.ok) throw new Error("Réponse inattendue de la fonction.");
  return result;
}
function clearPreview() {
  if (previewURL) URL.revokeObjectURL(previewURL);
  previewURL = null; previewKey = ""; previewName = "";
  $("preview").removeAttribute("src"); $("previewPanel").hidden = true;
}
function sessionUI() {
  $("loginPanel").hidden = !!session; $("testPanel").hidden = !session;
  $("sessionStatus").textContent = session ? "Connecté" : "Non connecté";
  if (!session) {
    clearPreview(); fileRows = []; $("files").replaceChildren(); $("photo").value="";
    $("fileStatus").textContent = "Aucune image sélectionnée.";
    indicator("auth","","À tester"); indicator("sql","","À tester"); indicator("b2","","À tester");
  }
}
$("loginForm").addEventListener("submit", event => {
  event.preventDefault();
  guarded("Connexion", async () => {
    const email = $("email").value.trim(), password = $("password").value;
    try {
      const res = await fetch(C.url+"/auth/v1/token?grant_type=password", {
        method:"POST",headers:{...headers(false),"Content-Type":"application/json"},
        body:JSON.stringify({email,password}),cache:"no-store"
      });
      const data = await parseResponse(res);
      if (!res.ok || !data?.access_token) throw new Error("HTTP "+res.status+" — vérifie l'adresse, le mot de passe et la confirmation du compte.");
      session = data;
      // Vérification du jeton par le service Auth, pas seulement de la réponse de connexion.
      const user = await fetch(C.url+"/auth/v1/user",{headers:headers(),cache:"no-store"});
      if (!user.ok) {session=null;throw new Error("Jeton non validé par Auth.");}
      sessionUI(); indicator("auth","ok","Connexion validée");
      log("Supabase Auth : connexion et jeton validés.");
    } finally { $("password").value = ""; }
  },()=>{session=null;sessionUI();indicator("auth","fail","Connexion échouée");});
});
$("logout").onclick=()=>guarded("Déconnexion",async()=>{
  try {
    const res=await fetch(C.url+"/auth/v1/logout?scope=local",{method:"POST",headers:headers()});
    log(res.ok?"Session révoquée côté Supabase.":"Session locale fermée ; révocation distante non confirmée (HTTP "+res.status+").");
  } catch {log("Session locale fermée ; révocation distante non confirmée.");}
  finally {session=null;sessionUI();}
});
$("sql").onclick=()=>guarded("PostgreSQL",async()=>{
  const path=C.url+"/rest/v1/infrastructure_test?select=message";
  const member=await fetch(path,{headers:headers(),cache:"no-store"});
  const data=await parseResponse(member);
  if (!member.ok || !Array.isArray(data) || data.length!==1 || data[0].message!=="SQL opérationnel") throw new Error("Lecture de la ligne de test non validée (HTTP "+member.status+"). Vérifie le script SQL.");
  const anonymous=await fetch(path,{headers:headers(false),cache:"no-store"});
  const anonymousData=await parseResponse(anonymous);
  if (!([401,403].includes(anonymous.status) || (anonymous.ok && Array.isArray(anonymousData) && anonymousData.length===0))) throw new Error("Le refus de lecture anonyme n'est pas confirmé.");
  indicator("sql","ok","RLS validé");log("SQL : ligne de test lisible avec le compte ; aucune donnée accessible sans connexion.");
},()=>indicator("sql","fail","Échec"));
$("ping").onclick=()=>guarded("Backblaze",async()=>{
  await edge("ping");indicator("b2","ok","Connexion validée");log("Backblaze : clé et accès au bucket validés.");
  await listFiles();
},()=>indicator("b2","fail","Échec"));
$("anonymous").onclick=()=>guarded("Accès anonyme",async()=>{
  try { await edge("ping",{},false); }
  catch(e) { if ([401,403].includes(e.status)) {log("Accès anonyme à la fonction refusé : HTTP "+e.status+".");return;} throw e; }
  throw new Error("ALERTE : la fonction a accepté une requête sans jeton.");
});
function bytes(n){return n<1024? n+" o":n<1048576?(n/1024).toFixed(1)+" Kio":(n/1048576).toFixed(2)+" Mio";}
function renderFiles(){
  const ul=$("files");ul.replaceChildren();
  if(!fileRows.length){const li=document.createElement("li");li.className="empty";li.textContent="Aucun fichier de test.";ul.append(li);}
  for(const f of fileRows){
    const li=document.createElement("li"),label=document.createElement("span"),buttons=document.createElement("div");
    label.textContent=f.key.split("/").pop()+" · "+bytes(f.size);
    buttons.className="file-buttons";
    for(const [text,handler,danger] of [["Afficher",()=>showImage(f.key),false],["Supprimer",()=>deleteImage(f.key),true]]){
      const b=document.createElement("button");b.type="button";b.textContent=text;b.className=danger?"danger":"secondary";b.disabled=busy;b.onclick=handler;buttons.append(b);
    }
    li.append(label,buttons);ul.append(li);
  }
}
async function listFiles(){
  const data=await edge("list");
  fileRows=data.files;renderFiles();
  log(fileRows.length+" fichier(s) de test dans Backblaze.");
}
$("refresh").onclick=()=>guarded("Liste",listFiles);
$("photo").onchange=()=>{
  const f=$("photo").files[0];
  $("fileStatus").textContent=f ? f.name+" · "+bytes(f.size) : "Aucune image sélectionnée.";
  $("upload").disabled=busy||!f;
};
function putFile(url, file){
  return new Promise((resolve,reject)=>{
    const x=new XMLHttpRequest();x.open("PUT",url);x.setRequestHeader("Content-Type",file.type);x.timeout=120000;
    x.upload.onprogress=e=>{if(e.lengthComputable)$("progress").value=Math.round(e.loaded/e.total*100);};
    x.onload=()=>x.status>=200&&x.status<300?resolve():reject(new Error("Envoi B2 HTTP "+x.status+"."));
    x.onerror=()=>reject(new Error("Transfert inaccessible : vérifier CORS, Internet et plafond Backblaze."));
    x.ontimeout=()=>reject(new Error("Délai de transfert dépassé."));x.send(file);
  });
}
$("upload").onclick=()=>guarded("Envoi photo",async()=>{
  const f=$("photo").files[0];
  if(!f||!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size<=0||f.size>C.maxBytes)throw new Error("Sélectionne un JPEG, PNG ou WebP non vide de 5 Mio maximum.");
  try{const img=await createImageBitmap(f);img.close();}catch{throw new Error("Le fichier ne semble pas être une image lisible.");}
  const ticket=await edge("upload",{type:f.type,size:f.size});
  $("progress").hidden=false;$("progress").value=0;
  try{
    await putFile(ticket.url,f);$("progress").value=100;
    const verified=await edge("verify",{key:ticket.key,size:f.size,type:f.type});
    if(!verified.verified)throw new Error("Taille ou type non conforme à l'envoi attendu.");
    log("Envoi direct B2 et vérification serveur validés ("+bytes(f.size)+").");
    indicator("b2","ok","Envoi validé");
    await listFiles();
    $("photo").value="";$("fileStatus").textContent="Envoi terminé. Sélectionne un fichier dans la liste pour l'afficher.";
  }finally{$("progress").hidden=true;}
},()=>indicator("b2","fail","Envoi non validé"));
function showImage(key){guarded("Lecture photo",async()=>{
  clearPreview();
  const data=await edge("read",{key});
  const res=await fetch(data.url,{cache:"no-store"});
  if(!res.ok)throw new Error("Lecture B2 HTTP "+res.status+".");
  const blob=await res.blob();
  if(!["image/jpeg","image/png","image/webp"].includes(blob.type)||blob.size>C.maxBytes)throw new Error("Image reçue non conforme.");
  if(blob.size!==data.size)throw new Error("Taille reçue non conforme.");
  previewURL=URL.createObjectURL(blob);previewName=key.split("/").pop();previewKey=key;
  $("preview").src=previewURL;$("previewCaption").textContent=previewName+" · "+bytes(blob.size);$("previewPanel").hidden=false;
  try{await $("preview").decode();}catch{clearPreview();throw new Error("L'image reçue ne peut pas être affichée.");}
  log("Lecture signée et affichage validés.");
  const privacy=await edge("private",{key});
  if(!privacy.private)throw new Error("ALERTE : la confidentialité du bucket n'est pas confirmée.");
  log("Lecture sans signature refusée par Backblaze (HTTP "+privacy.status+").");
});}
$("download").onclick=()=>{
  if(!previewURL)return;
  const a=document.createElement("a");a.href=previewURL;a.download=previewName;a.click();log("Téléchargement de l'image lancé.");
};
function deleteImage(key){
  if(!confirm("Supprimer définitivement toutes les versions de ce fichier de test ?"))return;
  guarded("Suppression",async()=>{
    const result=await edge("delete",{key});
    if(!result.deleted)throw new Error("Suppression non confirmée.");
    if(previewKey===key)clearPreview();
    log("Suppression définitive confirmée : "+result.versions+" version(s) ou marqueur(s) supprimé(s).");
    await listFiles();
  });
}
$("copyLog").onclick=async()=>{try{await navigator.clipboard.writeText($("log").textContent);log("Journal copié.");}catch{log("Copie indisponible : sélectionne le texte manuellement.");}};
sessionUI();
