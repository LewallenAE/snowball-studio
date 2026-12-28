"use client";
import {useState,useEffect,useContext} from "react";
import {EvidenceGrader} from "./evidence-grader";
import {DraftScope} from "./tab-drafts";
import {SubjectLesson} from "./subject-lesson";
import {labs} from "../content/subject-labs";
import {paths,topics} from "../content/engineering-paths";

export function PathMenu({group,current,choose}:{group:string;current:string;choose:(id:string)=>void}) {
  return <>{group==="RL Environments & Eval Engineering" && <button className="course-select" onClick={()=>choose("05")}><span>Start in workbook order →</span></button>}{paths.filter(p=>p.group===group).map(p=>
    <details key={p.title} className="track-group" open={p.ids.includes(current)}>
      <summary>{p.title}<i className="course-chevron" aria-hidden="true"/></summary>
      <div className="track-children">{p.ids.map(id=>
        <button key={id} className="course-select" aria-pressed={id===current} onClick={()=>choose(id)}>
          <span>{labs[id]?.title ?? topics[id].title}</span>
        </button>)}</div>
    </details>)}</>;
}

const sequence = paths.filter(p=>p.group==="RL Environments & Eval Engineering");

export function PathLesson({id,choose}:{id:string;choose:(id:string)=>void}) {
  const path=paths.find(p=>p.ids.includes(id))!;
  const topic=topics[id], at=path.ids.indexOf(id);
  const moduleIndex=sequence.indexOf(path);
  const inSequence=moduleIndex>=0;
  const previous=path.ids[at-1] ?? (inSequence ? sequence[moduleIndex-1]?.ids.at(-1) : undefined);
  const following=inSequence ? sequence[moduleIndex+1] : undefined;
  const next=path.ids[at+1] ?? following?.ids[0];
  const nextTitle=path.ids[at+1] ? topics[path.ids[at+1]].title : following?.title;
  const scope=useContext(DraftScope);
  const key=JSON.stringify(["snowball.path.v1",scope,id]);
  const [entry,set]=useState<{key:string;done:string[];notes:string}>();
  const [warn,warning]=useState(false);
  useEffect(()=>{
    let done:string[]=[], notes="";
    try {
      const saved=JSON.parse(localStorage.getItem(key)||"{}");
      if(Array.isArray(saved.done)) done=topic.tasks.filter(t=>saved.done.includes(t.id)).map(t=>t.id);
      if(typeof saved.notes==="string") notes=saved.notes;
    }catch{warning(true)}
    set({key,done,notes});
  },[key,topic]);
  if(!scope||entry?.key!==key) return <p>Loading progress…</p>;
  if(inSequence) return <SubjectLesson key={scope} id={id} scope={scope} choose={choose} previousNotes={entry.notes}/>;
  function save(done:string[],notes:string) {
    const next={key,done,notes};
    set(next);
    try {localStorage.setItem(key,JSON.stringify(next));warning(false)}catch{warning(true)}
  }
  const {done,notes}=entry;
  return <article className="dslesson pathlesson">
    <strong>{path.group} / {path.title}</strong>
    <h1>{topic.title}</h1>
    <p>{path.scope}</p>
    <div className="dsbar"><b>{inSequence ? "Module "+(moduleIndex+1)+" of "+sequence.length : id} · {done.length} / {topic.tasks.length} complete</b>
      {!inSequence && topic.rank>0 && <span>Research priority {topic.rank}</span>}
      {id.startsWith("M") && <span>{["Days 1–5","Days 6–10","Days 11–15","Days 16–21","Days 22–25","Days 26–30"][at]}</span>}</div>
    <progress aria-label="Topic progress" max={topic.tasks.length} value={done.length}/>
    <p>{topic.goal}</p>
    {topic.tasks.map(t=><section key={t.id} className="pathstep">
      <label><input type="checkbox" checked={done.includes(t.id)} onChange={e=>save(e.target.checked?[...done,t.id]:done.filter(k=>k!==t.id),notes)}/>
        <strong>{!inSequence && t.id+" · "}{t.title}</strong></label>
      {t.target && <code>{t.target}</code>}
      <p>{t.action}</p>
      {t.url && <a href={t.url} target="_blank" rel="noreferrer">Open resource ↗</a>}
    </section>)}
    <label>Build evidence<textarea value={notes} placeholder="Paste code, test output or observed results. Remove secrets before grading." onChange={e=>save(done,e.target.value)}/></label>
    <small role="status">{warn?"Storage unavailable. Changes will be lost when you leave.":"Self-checks and notes are saved in this browser."}</small>
    <EvidenceGrader key={key} topic={id} scope={scope} evidence={notes}/>
    <div className="dsbar">
      {previous && <button onClick={()=>choose(previous)}>← Previous</button>}
      {next ? <button className="solid" onClick={()=>choose(next)}>Next · {nextTitle} →</button> : <b>End of {path.title}</b>}
    </div>
  </article>;
}