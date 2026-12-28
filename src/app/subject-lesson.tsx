"use client";
import {useEffect, useRef, useState} from "react";
import {agentOrder as ordered, agentModules, topics} from "../content/engineering-paths";
import {labs, type Subject} from "../content/subject-labs";
import {pythonCodeLimit, startPythonRun, type PythonResult} from "../lib/python-runner";
import {LessonInterview} from "./lesson-interview";
import {EvidenceWorkshop} from "./evidence-workshop";

const steps = ["Walkthrough", "Repair", "Rebuild"];

type Props = {id:string; scope:string; choose:(id:string)=>void; previousNotes:string};
type Draft = {step:number; code:string[]; passed:boolean[]; notes:string; fields?:string[]};

export function SubjectLesson(props:Props) {
  const preference = "snowball.subject.v1:" + props.scope;
  const [subject, pick] = useState<Subject>();
  const [warn, setWarn] = useState(false);
  useEffect(() => {
    try {pick(localStorage.getItem(preference)==="coding" ? "coding" : "healthcare")}
    catch {pick("healthcare"); setWarn(true)}
  }, [preference]);
  function change(next:Subject) {
    pick(next);
    try {localStorage.setItem(preference,next); setWarn(false)} catch {setWarn(true)}
  }
  if(!subject) return <p>Loading subject…</p>;
  const index = ordered.indexOf(props.id);
  const path = agentModules.find(p=>p.ids.includes(props.id))!;
  return <article className="dslesson pathlesson subjectlab">
    <div className="dsbar">
      <b>{path.title} · Lesson {index+1} of {ordered.length}</b>
      <label>Subject matter <select value={subject} onChange={e=>change(e.target.value as Subject)}>
        <option value="healthcare">Healthcare</option>
        <option value="coding">Coding</option>
      </select></label>
    </div>
    {warn && <small role="alert">This browser could not save your subject preference.</small>}
    <small>{subject==="healthcare" ? "Bunkerhill interview practice · Synthetic records only. Never enter real patient data." : "Coding evaluations · Repository repairs and test reports"}</small>
    <h1>{labs[props.id].title}</h1>
    <button type="button" className="interviewJump" onClick={()=>{
      const heading=document.getElementById("interview-heading");
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:"start"});
    }}>Interview practice · 15 questions ↓</button>
    <Drill {...props} subject={subject} key={JSON.stringify([props.scope,subject,props.id])}/>
    <LessonInterview key={JSON.stringify([props.scope,subject,props.id])} id={props.id} subject={subject} scope={props.scope}/>
    <div className="dsbar">
      {index>0 && <button onClick={()=>props.choose(ordered[index-1])}>← Previous</button>}
      {index+1<ordered.length
        ? <button className="solid" onClick={()=>props.choose(ordered[index+1])}>Next · {labs[ordered[index+1]].title} →</button>
        : <button onClick={()=>props.choose(ordered[0])}>Review from the start</button>}
    </div>
  </article>;
}

function Drill({id,scope,subject,previousNotes}:Props & {subject:Subject}) {
  const lab = labs[id], v = lab[subject], topic = topics[id];
  const key = JSON.stringify(["snowball.lab.v1",scope,subject,id]);
  const initial = [v.code, v.code.replace(...lab.bug), "def solve(x):\n    pass"];
  const [draft, setDraft] = useState<Draft>(() => ({
    step:0, code:initial, passed:steps.map(()=>false), notes:""
  }));
  const [warn, setWarn] = useState(false);
  const [busy, status] = useState("");
  const [result, show] = useState<PythonResult>();
  const cancel = useRef<()=>void>(()=>{});
  useEffect(()=>{
    try {
      const d = JSON.parse(localStorage.getItem(key) || "null");
      if(d && [0,1,2].includes(d.step) && typeof d.notes==="string" &&
        Array.isArray(d.code) && Array.isArray(d.passed) &&
        steps.every((_,i)=>typeof d.code[i]==="string" && typeof d.passed[i]==="boolean"))
        setDraft({...d,fields:Array.isArray(d.fields) && d.fields.every((f:unknown)=>typeof f==='string') ? d.fields : undefined});
    } catch {setWarn(true)}
    return ()=>cancel.current();
  },[key]);
  const {step,code,passed,notes} = draft;
  function save(patch:Partial<Draft>) {
    const d = {...draft,...patch};
    setDraft(d);
    try {localStorage.setItem(key, JSON.stringify(d)); setWarn(false)} catch {setWarn(true)}
  }
  function edit(value:string) {
    show(undefined);
    save({code:code.map((c,i)=>i===step ? value : c), passed:passed.map((ok,i)=>i!==step && ok)});
  }
  function run() {
    status("Loading Python…");
    show(undefined);
    cancel.current = startPythonRun({source:code[step],checks:v.checks,anyPair:false},
      ()=>status("Running…"), r=>{
        status("");
        show(r);
        const success = !r.error && r.cases.length===v.checks.length && r.cases.every(c=>c.passed);
        save({passed:passed.map((ok,i)=>i===step ? success : ok)});
      });
  }
  const primary = topic.tasks.find(t=>t.url && t.id===lab.read) ?? topic.tasks.find(t=>t.url);
  return <>
    <p>{lab.concept}</p>
    <div className="lablinks">
      {primary && <a href={primary.url} target="_blank" rel="noreferrer">{topic.title===primary.title ? topic.title : topic.title+" · "+primary.title} ↗</a>}
      {v.links.map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}
    </div>
    <h2>{subject==="healthcare" ? "Healthcare" : "Coding"} case</h2>
    <p>{v.task}</p>
    <pre>{v.checks[0]}</pre>
    <p>{v.walk}</p>
    <div className="dsbar" role="group" aria-label="Practice steps">
      {steps.map((s,i)=><button key={s} aria-pressed={step===i} disabled={!!busy}
        onClick={()=>{show(undefined); save({step:i})}}>{passed[i] && "✓ "}{s}</button>)}
      <small>{passed.filter(Boolean).length} / 3 passed</small>
    </div>
    <p>{[
      "Predict the output of the first case. Run the example, then follow the values through the function.",
      "Run this version first. Find the failing case, explain the defect and fix it.",
      "Implement solve from memory. Use the cases to check your boundary conditions."
    ][step]}</p>
    {step!==0 && <details key={step}><summary>Show worked solution</summary><pre>{v.code}</pre></details>}
    <textarea className="labcode" aria-label="Python editor" spellCheck={false} autoCapitalize="off"
      rows={Math.max(8,code[step].split("\n").length+1)} maxLength={pythonCodeLimit}
      value={code[step]} readOnly={!!busy} onChange={e=>edit(e.target.value)}/>
    <div className="dsbar">
      <button disabled={!!busy || code[step]===initial[step]} onClick={()=>edit(initial[step])}>Reset {steps[step].toLowerCase()}</button>
      <button className="solid" disabled={!!busy || !code[step].trim()} onClick={run}>{busy || "Run tests"}</button>
    </div>
    <div role="status">
      {result?.error && <pre className="miss">{result.error}</pre>}
      {result?.output && <pre>{result.output}</pre>}
      {result && !result.error && <b className={passed[step]?"pass":"miss"}>
        {result.cases.filter(c=>c.passed).length} / {v.checks.length} cases passed
      </b>}
    </div>
    <details key={result?"ran":"new"} open={!!result && !passed[step]}>
      <summary>Test cases · {v.checks.length}</summary>
      {v.checks.map((c,i)=>{
        const r=result?.cases[i];
        return <pre key={i} className={r ? r.passed?"pass":"miss":""}>{c}
          {r && (r.passed?"\nPassed":"\n"+(r.error || "Received "+r.actual))}</pre>
      })}
    </details>
    <h2>Apply it to {subject==="healthcare"?"the review workflow":"a repository repair"}</h2>
    <p>{v.bridge}</p>
    {v.example && <pre>{v.example}</pre>}
    <p><strong>Practice goal</strong> · {v.apply}</p>
    <details>
      <summary>Sources · {topic.title}</summary>
      {topic.tasks.filter(t=>t.url).map(t=><p key={t.id}><a href={t.url} target="_blank" rel="noreferrer">{t.title} ↗</a><br/>{t.action}</p>)}
    </details>
    {previousNotes && <details><summary>Earlier notes for this topic</summary><pre>{previousNotes}</pre></details>}
    {notes && <details open={!draft.fields}><summary>Original evidence draft · saved</summary><pre>{notes}</pre>
      <small>Reuse any relevant parts in the fields below. Your original text stays here.</small></details>}
    <EvidenceWorkshop id={id} subject={subject} scope={scope} fields={draft.fields??[notes]} busy={!!busy}
      save={fields=>save({fields})}/>
    <small role="status">{warn?"Local storage unavailable. Copy your work before leaving.":"Your drafts and test progress are saved for this subject in this browser."}</small>
  </>;
}
