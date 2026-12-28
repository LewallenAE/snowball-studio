"use client";
import {useState} from "react";
import {checkFields,evidenceGuide} from "../content/evidence-guides";
import type {Subject} from "../content/subject-labs";
import {EvidenceGrader} from "./evidence-grader";

function HandoffTrace({subject}:{subject:Subject}){
  const [scenario,choose]=useState("missing");
  const health=subject==="healthcare";
  const id=health?"p7":"r7", other=health?"p8":"r8";
  const fetch=health?"fetch_chart":"run_tests", draft=health?"draft_referral":"propose_patch";
  const stop=health?"review":"maintainer", ready=health?"final":"passed";
  const result=scenario==="missing"?"missing":ready;
  const owner=scenario==="wrong"?other:id;
  return <section className="handoff">
    <h3>Follow one missing result</h3>
    <p>Start with [{id}, {id}, missing]. Choose what the tool returns. This simulation runs locally.</p>
    <div className="dsbar">{[["missing","Still missing"],["valid","Matching result"],["wrong","Wrong owner"]].map(([key,name])=>
      <button key={key} aria-pressed={scenario===key} onClick={()=>choose(key)}>{name}</button>)}</div>
    <ol aria-live="polite">
      <li>solve requests <code>{fetch}</code>. The caller sets attempted to true before making the call.</li>
      <li>The tool returns owner <code>{owner}</code> and status <code>{result}</code>.</li>
      <li>{scenario==="missing" ? <>solve asks again. The caller sees attempted is already true, blocks a second call and returns <code>{stop}</code>.</> :
        scenario==="wrong" ? <>The returned owner differs from {id}. The router selects <code>{stop}</code> and the caller stops.</> :
        <>Both IDs match. The caller accepts <code>{draft}</code> and stops at a draft.</>}</li>
    </ol>
    <strong>Tool calls to {fetch} · 1</strong>
  </section>;
}

type Props={id:string; subject:Subject; scope:string; fields:string[]; save:(values:string[])=>void; busy:boolean};
export function EvidenceWorkshop({id,subject,scope,fields,save,busy}:Props) {
  const guide=evidenceGuide(id,subject);
  const errors=checkFields(id,subject,fields);
  const [checked,check]=useState(false);
  const count=errors.filter(Boolean).length;
  const evidence=JSON.stringify(guide.map((_,i)=>(fields[i]||"").trim()));
  return <section className="workshop">
    {id==="skills" && <HandoffTrace subject={subject}/>}
    <h2>Build evidence</h2>
    <p>The Python tests check your function. This part checks your reasoning. Each item below is graded separately. Use synthetic examples only. Leave out secrets.</p>
    <details open={id==="skills"}>
      <summary>Worked submission · {guide.length} parts</summary>
      {guide.map(({label,worked},i)=><div key={label}>
        <strong>{i+1}. {label}</strong><pre>{worked}</pre>
      </div>)}
    </details>
    <h3>Your turn</h3>
    {id==="skills" && <p>Try a new case using <code>{subject==="healthcare"?"p12":"r12"}</code> as the target and <code>{subject==="healthcare"?"p13":"r13"}</code> for the mismatch. Any consistent example IDs work. You can explain the guard in words.</p>}
    {guide.map(({label,requirement},i)=><div key={label} className="evidenceField">
      <label><strong>{i+1}. {label}</strong>
        <span>{requirement}</span>
        <textarea value={fields[i]||""} disabled={busy} maxLength={24000}
          aria-invalid={checked && !!errors[i]}
          onChange={e=>save(guide.map((_,j)=>i===j?e.target.value:fields[j]||""))}/>
      </label>
      {checked && errors[i] && <span className="miss">{errors[i]}</span>}
    </div>)}
    <div className="dsbar">
      <button onClick={()=>check(true)}>Check evidence · Free</button>
      <span role="status">{count ? count+" of "+guide.length+" parts need attention" : "Local checks complete"}</span>
    </div>
    <small>Free checks run in this browser and flag missing parts. They cannot verify correctness. AI review is optional and sends all your answers together.</small>
    <EvidenceGrader topic={id} subject={subject} scope={scope} evidence={evidence} blocked={count>0 || busy}/>
  </section>;
}
