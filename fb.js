// Firebase: accounts, cloud sync and AI scan for Kilo Goal (Spark plan, no cost).
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,doc,getDoc,setDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import {getAI,getGenerativeModel,GoogleAIBackend} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js';

// Public web config (safe to ship in client code; access is enforced by security rules + App Check).
const app=initializeApp({
  apiKey:'AIzaSyBOrdTXCtxjMKfa8jNJutjorUAb1F9O8j8',
  authDomain:'kilo-goal.firebaseapp.com',
  projectId:'kilo-goal',
  storageBucket:'kilo-goal.firebasestorage.app',
  messagingSenderId:'743585064704',
  appId:'1:743585064704:web:c55641b3e2233748eaf5e5'
});
try{initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider('6LeunDkuAAAAAD0wQDdHke4GtbGxvC0OW8kNBdWY'),isTokenAutoRefreshEnabled:true})}catch(e){console.warn('App Check',e)}
const auth=getAuth(app);
let db;try{db=initializeFirestore(app,{localCache:persistentLocalCache()})}catch(e){db=initializeFirestore(app,{})}
const ai=getAI(app,{backend:new GoogleAIBackend()});
const MODELS=['gemini-3.6-flash','gemini-3.5-flash','gemini-3.5-flash-lite'];
const b64=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(b)});
const ref=k=>doc(db,'users',auth.currentUser.uid,'kg',k);
const nice=e=>{const c=e&&e.code||'';return({
  'auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'No account with that email — tap Create account.',
  'auth/email-already-in-use':'That email already has an account — sign in instead.','auth/weak-password':'Password needs at least 6 characters.',
  'auth/invalid-email':'That email address looks wrong.','auth/too-many-requests':'Too many tries — wait a few minutes.','auth/network-request-failed':'No internet connection.',
  'auth/popup-closed-by-user':'Google sign-in was closed.','auth/popup-blocked':'Popup was blocked — allow popups or use email.','auth/web-storage-unsupported':'This browser blocks sign-in storage — open in Chrome or Safari, or use email.','auth/internal-error':'Sign-in failed in this browser — try email, or open in Chrome/Safari.','auth/unauthorized-domain':'This site is not authorized for sign-in yet.'
})[c]||(e&&e.message)||'Something went wrong.'};
let first=true,resolveFirst;const ready=new Promise(r=>resolveFirst=r);
getRedirectResult(auth).catch(()=>{});
window.KGFB={
  ready,
  user:()=>auth.currentUser,
  get:async k=>{const s=await getDoc(ref(k));return s.exists()?s.data():null},
  set:(k,v)=>setDoc(ref(k),v),
  google:async()=>{const p=new GoogleAuthProvider();try{await signInWithPopup(auth,p)}catch(e){if(/popup-blocked|operation-not-supported|cancelled-popup/.test(e.code||''))return signInWithRedirect(auth,p);throw e}},
  signUp:(e,p)=>createUserWithEmailAndPassword(auth,e,p),
  signIn:(e,p)=>signInWithEmailAndPassword(auth,e,p),
  reset:e=>sendPasswordResetEmail(auth,e),
  out:()=>signOut(auth),
  nice,
  gen:async(prompt,blob)=>{
    const parts=[prompt];if(blob)parts.push({inlineData:{data:await b64(blob),mimeType:blob.type||'image/jpeg'}});
    let last;for(const model of MODELS){try{const m=getGenerativeModel(ai,{model,generationConfig:{temperature:0.2,responseMimeType:'application/json'}});const r=await m.generateContent(parts);return r.response.text()}
      catch(e){last=e;if(/429|quota|exhausted/i.test(String(e&&e.message)))break;continue}}
    const msg=String(last&&last.message||'');
    throw new Error(/429|quota|exhausted/i.test(msg)?'Free AI limit reached for now — try again later or use Search foods.':/app.?check|attestation/i.test(msg)?'AI security check failed — reload the page and try again.':'AI error: '+msg.slice(0,140));
  }
};
onAuthStateChanged(auth,u=>{if(first){first=false;resolveFirst(u)}else window.dispatchEvent(new CustomEvent('kg-auth',{detail:u}))});
