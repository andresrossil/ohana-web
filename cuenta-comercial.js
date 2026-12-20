import { createClient } from './supabase-dev.js';
const home='https://ohananatural.com/mi-cuenta/';
const db=createClient('https://fkkmhdwgldddoylnxnnh.supabase.co','sb_publishable_GCvZK0RfcbRs4UEKQQOM0w_cn_UCGkh',{auth:{flowType:'pkce',detectSessionInUrl:false,storageKey:'ohana-web-prod-auth'}});
const form=document.querySelector('#account-form'), status=document.querySelector('#account-message');
const action=document.querySelector('#action'), options=document.querySelector('#options');
const sessionPanel=document.querySelector('#session');
const screens={
 login:[['email','password'],'Iniciar sesión'],register:[['email','password'],'Crear cuenta'],
 confirm:[['email','token'],'Verificar correo'],recover:[['email'],'Enviar código'],
 recoveryCode:[['email','token'],'Verificar código'],password:[['password'],'Guardar contraseña']
};
let screen, recoveryUser;
const url=new URL(location.href), redirectCode=url.searchParams.get('code');
const initial=url.searchParams.get('flow');
if(url.search||url.hash) history.replaceState(null,'',url.pathname);
function show(next){
 screen=next; form.hidden=false; form.style.display='grid';
 const [fields,title]=screens[next]; action.textContent=title;
 for(const label of form.querySelectorAll('[data-field]')){
  const name=label.dataset.field; const input=form.elements[name]; const visible=fields.includes(name);
  label.hidden=!visible; input.required=visible; input.disabled=!visible;
  if(!visible&&name!=='email') input.value='';
 }
 form.elements.password.autocomplete=next==='login'?'current-password':'new-password';
}
function signedIn(user){
 options.hidden=true; form.hidden=true; form.style.display='none'; sessionPanel.hidden=false;
 document.querySelector('#email-display').textContent=user.email;
}
function check(result){if(result.error) throw result.error;return result.data;}
for(const button of options.querySelectorAll('[data-show]')) button.onclick=()=>{status.textContent='';show(button.dataset.show);};
document.querySelector('#logout').onclick=async()=>{try{check(await db.auth.signOut({scope:'local'}));sessionPanel.hidden=true;options.hidden=false;show('login');status.textContent='Sesión cerrada.';}catch{status.textContent='No pudimos cerrar la sesión. Inténtalo de nuevo.';}};
form.addEventListener('submit',async event=>{
 event.preventDefault(); action.disabled=true; status.textContent=''; 
 const email=form.elements.email.value.trim(), token=form.elements.token.value.trim(), password=form.elements.password.value;
 try{
  if(screen==='register'){
   check(await db.auth.signUp({email,password,options:{emailRedirectTo:home+'?flow=confirm'}}));
   show('confirm');status.textContent='Revisa tu correo e introduce el código de confirmación.';
  }else if(screen==='login'){
   const {user}=check(await db.auth.signInWithPassword({email,password})); signedIn(user);
  }else if(screen==='recover'){
   check(await db.auth.resetPasswordForEmail(email,{redirectTo:home+'?flow=recovery'}));
   show('recoveryCode');status.textContent='Si el correo está registrado, recibirás un código.';
  }else if(screen==='confirm'||screen==='recoveryCode'){
   const recovery=screen==='recoveryCode';
   const result=check(await db.auth.verifyOtp({email,token,type:recovery?'recovery':'email'}));
   const {user}=check(await db.auth.getUser());
   if(!result.session||!user||user.id!==result.user?.id) throw Error('missing_session');
   if(recovery){recoveryUser=user.id;show('password');}else{signedIn(user);status.textContent='Correo confirmado.';}
  }else if(screen==='password'){
   const {user}=check(await db.auth.getUser());
   if(!recoveryUser||recoveryUser!==user?.id) throw Error('missing_recovery');
   check(await db.auth.updateUser({password}));
   recoveryUser=undefined;signedIn(user);status.textContent='Contraseña actualizada.';
  }
 }catch(error){status.textContent=error.status===429?'Se alcanzó el límite de envíos. Intenta más tarde.':'No pudimos completar la solicitud. Revisa los datos o pide un código nuevo.';}
 finally{form.elements.password.value='';form.elements.token.value='';action.disabled=false;}
});
show(initial==='recovery'?'recoveryCode':initial==='confirm'?'confirm':'login');
try{
 if(redirectCode) check(await db.auth.exchangeCodeForSession(redirectCode));
 else if(initial==='confirm'||initial==='recovery') throw null;
 const {session}=check(await db.auth.getSession());
 if(session){const {user}=check(await db.auth.getUser());if(user?.email_confirmed_at)signedIn(user);}
}catch(error){if(error&&redirectCode)status.textContent='No pudimos confirmar el enlace. Puedes verificar con el código del correo.';}
