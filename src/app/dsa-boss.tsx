"use client";
import {useState} from "react";
import {Editor} from "./dsa-lesson";
import {useTabDraft} from "./tab-drafts";
import {difficulties,type Challenge,type Difficulty} from "../lib/dsa-types";

export function DsaBoss({chunk,title,qualified,pass}:{chunk:string;title:string;qualified:boolean;pass:()=>void}) {
  const [difficulty,pick]=useState<Difficulty>("Intro");
  const [language,select]=useTabDraft("dsa-language");
  const lang=language==="javascript"?"javascript":"python";
  const [record,save,ready]=useTabDraft("dsa-boss",chunk,difficulty);
  const [busy,set]=useState("");
  const [notice,say]=useState("");
  const challenge:Challenge|undefined=record ? JSON.parse(record) : undefined;
  async function request(code?:string) {
    if(busy) return;
    set(code?"Reviewing solution…":"Creating a new problem…");
    say("");
    try {
      const response=await fetch("/api/practice",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:code?"dsa_review":"dsa_generate",chunk,difficulty,language:lang,code,challenge:code?challenge:undefined})});
      const data=await response.json();
      if(!response.ok){say(data.error||"Request failed. Try again.");return}
      if(code) {
        if(data.report.qualified) pass();
        say((data.report.qualified?"Passed · ":"Needs work · ")+data.report.summary);
      } else save(JSON.stringify(data.challenge));
    }catch{say("Could not reach the instructor. Please retry.")}
    finally{set("")}
  }
  return <article className="dslesson">
    <strong>{title}</strong>
    <h1>Unit Boss</h1>
    {qualified && <strong className="boss-complete">✓ Unit qualified</strong>}
    <p>Choose a difficulty to generate a custom problem. Pass the examples, then submit your solution for review. A pass at any difficulty qualifies the unit.</p>
    <div className="dsbar">{difficulties.map(level=>
      <button key={level} aria-pressed={difficulty===level} disabled={!!busy} onClick={()=>{pick(level);say("")}}>{level}</button>)}</div>
    <div className="dsbar"><button className="solid" disabled={!ready||!!busy} onClick={()=>request()}>{challenge?"Generate another":"Generate problem"}</button></div>
    <p role="status">{busy||notice}</p>
    {challenge && <>
      <h2>{challenge.title}</h2>
      <p style={{whiteSpace:"pre-wrap"}}>{challenge.problem}</p>
      <p><b>Constraints</b> · {challenge.constraints}</p>
      <details open><summary>Examples</summary>
        {challenge.cases.map(([x,y],i)=><div key={i} style={{overflowWrap:"anywhere"}}><code>solve({JSON.stringify(x)}) → {JSON.stringify(y)}</code></div>)}</details>
      <Editor key={challenge.token+lang} id={"boss-"+challenge.token} lang={lang} select={select} challenge={challenge.cases}
        busy={!!busy} review={code=>{window.scrollTo(0,0);void request(code)}}/>
    </>}
  </article>;
}