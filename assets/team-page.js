/* Saved skin for linked pages; matches the player's JSON-backed preference store. */
(() => {
 const skins=new Set(['pixel','retro','theatre','stadium','modern','cozy','metal','ivory','gutter']);
 function applySkin(){
  let skin='pixel';
  try {const raw=localStorage.getItem('re_skin');let saved=raw;try{saved=JSON.parse(raw);}catch{}if(skins.has(saved))skin=saved;}catch{}
  if(document.body)document.body.dataset.skin=skin;
 }
 applySkin();
 addEventListener('pageshow',applySkin);
 addEventListener('storage',event=>{if(event.key==='re_skin'||event.key===null)applySkin();});
})();
