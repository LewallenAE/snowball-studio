"use client";
import type { GradingGroup } from "../lib/grading-models";
import {useEffect,useState} from "react";

import {fingerprint,readReview,reviewKey,reviewOnce,type Review} from "../lib/evidence-cache";

async function request(body:object, signal?:AbortSignal) {
  const response=await fetch("/api/practice",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data) throw new Error(data?.error || "Grading is unavailable on this deployment.");
  return data;
}

export function EvidenceGrader({topic,scope,evidence,subject,blocked=false}:{blocked?:boolean;topic:string;scope:string;evidence:string;subject?:"healthcare"|"coding"}) {
  const preference="snowball.evidence.model:"+scope;
  const [groups,setGroups]=useState<GradingGroup[]>([]);
  const [model,select]=useState("");
  const [notice,say]=useState("Loading grading models…");
  const [attempt,retry]=useState(0);
  const [busy,setBusy]=useState(false);
  const [review,setReview]=useState<{key:string;source:string;result:Review}>();
  useEffect(()=>{
    if(scope==="guest"){say("Sign in as the studio owner to use AI grading.");return}
    const controller=new AbortController();
    say("Loading grading models…");
    request({action:"grading_models"},controller.signal).then(data=>{
      if(controller.signal.aborted) return;
      if(!data.canUseAI){say("AI grading requires the studio owner account.");return}
      const list:GradingGroup[]=data.groups;
      const choices=list.flatMap(g=>g.models.map(m=>m.id));
      if(!choices.length){say("No grading models are configured here.");return}
      let saved="";
      try {saved=localStorage.getItem(preference)??""}catch{}
      setGroups(list);
      select(choices.includes(saved)?saved:choices[0]);
      say("");
    }).catch(e=>{if(!controller.signal.aborted) say(e.message)});
    return ()=>controller.abort();
  },[scope,preference,attempt]);

  const key=reviewKey(scope,topic,subject,model);
  const source=evidence.trim();
  const result=review?.key===key && review.source===source ? review.result : undefined;
  useEffect(()=>{
    if(!model || !source || blocked || result) return;
    let stale=false;
    const timer=window.setTimeout(()=>{
      fingerprint(source).then(digest=>{
        const cached=readReview(key,digest);
        if(cached && !stale) setReview({key,source,result:cached});
      }).catch(()=>{if(!stale) say("Review cache unavailable. Paid grading paused.")});
    },250);
    return ()=>{stale=true;window.clearTimeout(timer)};
  },[key,model,source,blocked,result]);

  async function grade(){
    if(busy || blocked || result || !model || !source || evidence.length>24000) return;
    setBusy(true);
    say("");
    try {
      const digest=await fingerprint(source);
      const response=await reviewOnce(key,digest,()=>request({action:"grade_evidence",topic,model,evidence,subject}));
      setReview({key,source,result:response});
    }catch(e){say(e instanceof Error?e.message:"Could not grade evidence.")}
    finally{setBusy(false)}
  }
  const selected=groups.flatMap(g=>g.models).find(m=>m.id===model);
  const long=evidence.length>24000;
  return <section aria-label="Build evidence grading">
    <div className="dsbar">
      <label style={{minWidth:0,maxWidth:"100%"}}>Grading model{" "}
        <select style={{maxWidth:"100%"}} disabled={busy||!groups.length} value={model} onChange={e=>{
          select(e.target.value);setReview(undefined);say("");
          try{localStorage.setItem(preference,e.target.value)}catch{}
        }}>
          {!groups.length && <option value="">No model available</option>}
          {groups.map(group=><optgroup key={group.provider} label={group.provider}>
            {group.models.map(m=><option key={m.id} value={m.id}>
              {m.label} · {m.estimate===null?"Price unavailable":"~$"+Number(m.estimate.toFixed(6))}
            </option>)}
          </optgroup>)}
        </select>
      </label>
      <button className="solid" disabled={busy||blocked||!!result||!model||!source||long} onClick={grade}>
        {busy?"Grading…":result?"Review saved":"Grade evidence · Paid"}
      </button>
    </div>
    {selected && <div style={{marginBottom:8}}><small>
      Estimated USD per grade for 2,000 input and 500 output tokens.
      {selected.input!==null && <> Selected rates · ${selected.input} input / ${selected.output} output per million tokens.</>}
    </small></div>}
    <small>Paid grading sends your evidence to the selected model. The last review for this lesson, subject and model is reused in this browser. Links are not opened.</small>
    <div role="status" aria-live="polite">
      {notice && <p>{notice} {!groups.length && scope!=="guest" && !notice.startsWith("Loading") &&
        <button onClick={()=>retry(n=>n+1)}>Retry</button>}</p>}
      {long && <p>Shorten your submission to 24,000 characters to grade it.</p>}
      {result && <div className="dsresults">
        <strong className={result.passed?"pass":"miss"}>{result.passed?"Pass":"Needs work"} · {result.model}</strong>
        {result.items?.map(item=><div className="reviewItem" key={item.label}>
          <b className={item.passed?"pass":"miss"}>{item.passed?"✓ ":"Revise · "}{item.label}</b>
          <div>{item.reason}</div>
        </div>) ?? <p>{result.findings}</p>}
        <p><b>Next step</b> · {result.nextStep}</p>
      </div>}
      {review?.key===key && !result && <p>Draft changed. Your previous review stays saved until you request a new one.</p>}
    </div>
  </section>;
}
