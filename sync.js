(()=>{
const box=document.createElement('div');box.className='row';box.style.marginTop='11px';
box.innerHTML='<button id="acct">Sign in to sync</button><small id="who"></small>';
$('.app').append(box);
const dlg=document.createElement('dialog');
dlg.innerHTML='<form method="dialog"><label>Email<input id="em" type="email" autocomplete="username" required></label><label>Password<input id="pw" type="password" minlength="6" autocomplete="current-password" required></label><div class="row"><button class="pri" value="in">Sign in</button><button value="up">Create account</button><button value="x" formnovalidate>Cancel</button></div></form>';
document.body.append(dlg);
const cfg=window.DAYHB||{};
if(!window.supabase||!/^https:/.test(cfg.url||'')){$('#acct').onclick=()=>toast(window.supabase?'Add your Supabase keys in config.js':'Sync is unavailable offline');return}
const sb=supabase.createClient(cfg.url,cfg.key);
const read=(k,d)=>{try{return JSON.parse(localStorage[k])??d}catch(e){return d}},keep=(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch(e){}};
let user=null,dirty=read('dirty',{}),chain=Promise.resolve();
const mark=id=>{dirty[id]=(dirty[id]||0)+1;keep('dirty',dirty)};
const run=f=>chain=chain.then(f).catch(()=>{$('#who').textContent='Offline. Changes will sync later.'});
async function push(){
 if(!user)return;
 for(const [id,n] of Object.entries(dirty)){
  const h=H.find(x=>x.id==id);
  const {error}=h?await sb.from('habits').upsert({user_id:user.id,id,data:h}):await sb.from('habits').delete().eq('id',id).eq('user_id',user.id);
  if(error)throw error;
  if(dirty[id]==n){delete dirty[id];keep('dirty',dirty)}}
 $('#who').textContent='Synced: '+user.email}
async function pull(){
 if(!user)return;
 await push();
 const {data,error}=await sb.from('habits').select('data');if(error)throw error;
 H=[...data.map(r=>clean(r.data)).filter(h=>!dirty[h.id]),...H.filter(h=>dirty[h.id])].sort((a,b)=>a.order-b.order);
 local();if(!document.activeElement?.dataset?.note)render()}
write=id=>{local();mark(id);run(push)};
sb.auth.onAuthStateChange((ev,s)=>setTimeout(()=>{
 const next=s?.user||null,changed=next?.id!=user?.id;user=next;
 $('#acct').textContent=user?'Sign out':'Sign in to sync';
 if(!user){$('#who').textContent='';return}
 if(!changed)return;
 const owner=read('owner','');
 if(owner&&owner!=user.id){H=[];dirty={};local()}
 if(!owner)H.forEach(h=>mark(h.id));
 keep('owner',user.id);keep('dirty',dirty);render();run(pull)}));
$('#acct').onclick=async()=>{
 if(!user)return dlg.showModal();
 await run(push);
 if(Object.keys(dirty).length)return toast('Connect to the internet before signing out');
 await sb.auth.signOut();H=[];local();keep('owner','');render()};
dlg.onclose=async()=>{
 const v=dlg.returnValue;dlg.returnValue='';if(v!='in'&&v!='up')return;
 const c={email:$('#em').value,password:$('#pw').value};$('#pw').value='';
 const {data,error}=v=='in'?await sb.auth.signInWithPassword(c):await sb.auth.signUp({...c,options:{emailRedirectTo:location.href}});
 toast(error?error.message:data.session?'Signed in':'Check your email to confirm')};
addEventListener('online',()=>run(pull));
document.addEventListener('visibilitychange',()=>document.hidden||run(pull));
})();
