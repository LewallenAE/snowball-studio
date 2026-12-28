export type Review = {
  model:string; passed:boolean; findings:string; nextStep:string;
  items?:{label:string;passed:boolean;reason:string}[]
};
type Entry = {digest:string; result:Review};
const pending = new Map<string,Promise<Review>>();
const memory = new Map<string,Entry>();

export function reviewKey(scope:string,topic:string,subject:string|undefined,model:string){
  return JSON.stringify(["snowball.review.v2",scope,topic,subject,model]);
}

// Store feedback and a fingerprint, never another copy of the submission.
export async function fingerprint(text:string) {
  const bytes=new TextEncoder().encode(text.trim());
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,"0")).join("");
}

export function readReview(key:string,digest:string):Review|undefined {
  const local=memory.get(key);
  if(local?.digest===digest) return local.result;
  try {
    const saved=JSON.parse(localStorage.getItem(key)||"null");
    if(saved?.digest===digest && typeof saved.result?.passed==="boolean" &&
      typeof saved.result?.findings==="string" && typeof saved.result?.nextStep==="string")
      return saved.result;
  }catch{}
}

export async function reviewOnce(key:string,digest:string,send:()=>Promise<Review>){
  const existing=readReview(key,digest);
  if(existing) return existing;
  const id=key+digest;
  const active=pending.get(id);
  if(active) return active;
  const promise=send().then(result=>{
    const entry={result,digest};
    memory.set(key,entry);
    try {localStorage.setItem(key,JSON.stringify(entry))}catch{}
    return result;
  }).finally(()=>pending.delete(id));
  pending.set(id,promise);
  return promise;
}
