"use client";
import {useEffect,useState} from "react";

type Review = {model:string; passed:boolean; findings:string; nextStep:string};

async function request(body:object, signal?:AbortSignal) {
  const response=await fetch("/api/practice",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data) throw new Error(data?.error || "Grading is unavailable on this deployment.");
  return data;
}

export function EvidenceGrader({topic,scope,evidence}:{topic:string;scope:string;evidence:string}) {
  const preference="snowball.evidence.model:"+scope;
  const [models,setModels]=useState<string[]>([]);
  const [model,select]=useState("");
  const [notice,say]=useState("Loading grading models…");
  const [attempt,retry]=useState(0);
  const [busy,setBusy]=useState(false);
  const [review,setReview]=useState<{source:string;result:Review}>();
  useEffect(()=>{
    if(scope==="guest"){say("Sign in as the studio owner to use AI grading.");return}
    const controller=new AbortController();
    say("Loading grading models…");
    request({action:"models"},controller.signal).then(data=>{
      if(controller.signal.aborted) return;
      if(!data.canUseAI){say("AI grading requires the studio owner account.");return}
      const choices:string[]=data.models;
      if(!choices.length){say("No grading models are configured here.");return}
      let saved="";
      try {saved=localStorage.getItem(preference)??""}catch{}
      setModels(choices);
      select(choices.includes(saved)?saved:choices[0]);
      say("");
    }).catch(e=>{if(!controller.signal.aborted) say(e.message)});
    return ()=>controller.abort();
  },[scope,preference,attempt]);

  async function grade(){
    setBusy(true);
    say("");
    setReview(undefined);
    try {
      const result=await request({action:"grade_evidence",topic,model,evidence});
      setReview({source:evidence,result});
    }catch(e){say(e instanceof Error?e.message:"Could not grade evidence.")}
    finally{setBusy(false)}
  }
  const result=review?.source===evidence ? review.result : undefined;
  const long=evidence.length>24000;
  return <section aria-label="Build evidence grading">
    <div className="dsbar">
      <label>Grading model{" "}
        <select style={{maxWidth:"100%"}} disabled={busy||!models.length} value={model} onChange={e=>{
          select(e.target.value);setReview(undefined);say("");
          try{localStorage.setItem(preference,e.target.value)}catch{}
        }}>
          {!models.length && <option value="">No model available</option>}
          {models.map(m=><option key={m} value={m}>{m}</option>)}
        </select>
      </label>
      <button className="solid" disabled={busy||!model||!evidence.trim()||long} onClick={grade}>
        {busy?"Grading…":"Grade evidence"}
      </button>
    </div>
    <small>Grading sends the text above to the selected model. Paste the relevant output directly. Links are not opened.</small>
    <div role="status" aria-live="polite">
      {notice && <p>{notice} {!models.length && scope!=="guest" && !notice.startsWith("Loading") &&
        <button onClick={()=>retry(n=>n+1)}>Retry</button>}</p>}
      {long && <p>Shorten your submission to 24,000 characters to grade it.</p>}
      {result && <div className="dsresults">
        <strong className={result.passed?"pass":"miss"}>{result.passed?"Pass":"Needs work"} · {result.model}</strong>
        <p>{result.findings}</p>
        <p><b>Next step</b> · {result.nextStep}</p>
      </div>}
      {review && !result && <p>Evidence changed. Grade again for updated feedback.</p>}
    </div>
  </section>;
}
