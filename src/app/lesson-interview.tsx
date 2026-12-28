"use client";

import {useEffect, useState} from "react";
import type {Subject} from "../content/subject-labs";
import {interviewFor, interviewers, type Interviewer} from "../content/interview-questions";

type Props = {id:string; scope:string; subject:Subject};

export function LessonInterview({id,scope,subject}:Props) {
  const {focus,questions}=interviewFor(id,subject);
  const [role,pickRole]=useState<Interviewer | "All">("All");
  const [single,pickOne]=useState<string>();
  const [done,setDone]=useState<string[]>([]);
  const [warning,warn]=useState(false);
  const key=JSON.stringify(["snowball.interview.v1",scope,subject,id]);
  useEffect(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(key) || "[]");
      if(Array.isArray(saved)) setDone(interviewFor(id,subject).questions
        .map(q=>q.question).filter(q=>saved.includes(q)));
    } catch {warn(true)}
  },[key,id,subject]);

  function mark(question:string) {
    const next=done.includes(question) ? done.filter(q=>q!==question) : [...done,question];
    setDone(next);
    try {localStorage.setItem(key,JSON.stringify(next));warn(false)} catch {warn(true)}
  }
  const pool=questions.filter(q=>role==="All" || role===q.role);
  function draw() {
    const others=pool.filter(q=>q.question!==single);
    const fresh=others.filter(q=>!done.includes(q.question));
    const choices=fresh.length ? fresh : others;
    pickOne(choices[Math.floor(Math.random()*choices.length)].question);
  }
  const shown=single ? pool.filter(q=>q.question===single) : pool;

  return <section className="interviewPrep" aria-labelledby="interview-heading">
    <h2 tabIndex={-1} id="interview-heading">How this translates to the interview</h2>
    <p>{focus}</p>
    <p>Answer aloud first. Give a specific example from this lesson, explain your decision and say how you would check it. Open a question to compare your answer.</p>
    <div className="dsbar" role="group" aria-label="Filter by interviewer">
      {(["All",...interviewers] as const).map(r=>
        <button type="button" key={r} aria-pressed={role===r}
          onClick={()=>{pickRole(r);pickOne(undefined)}}>{r} ({r==="All"?questions.length:questions.filter(q=>q.role===r).length})</button>)}
    </div>
    <div className="dsbar">
      <b aria-live="polite">{done.length} / {questions.length} practiced</b>
      {single && <button type="button" onClick={()=>pickOne(undefined)}>Show list</button>}
      <button type="button" className="solid" onClick={draw}>{single?"Another question":"Practice one question"}</button>
    </div>
    <div aria-live="polite">
      {shown.map(({role:label,question,guide})=>
        <details key={(single?"one":"list")+question}>
          <summary>
            <span>{label}{done.includes(question)?" · Practiced":""}</span>
            {question}
          </summary>
          <div className="interviewAnswer">
            <strong>What a strong answer covers</strong>
            <p>{guide}</p>
            <button type="button" aria-pressed={done.includes(question)} onClick={()=>mark(question)}>
              {done.includes(question)?"Practiced · Undo":"Mark practiced"}
            </button>
          </div>
        </details>)}
    </div>
    <small>{warning?"Practice marks could not be saved in this browser.":"Practice marks are saved for this subject in this browser."} These are practice prompts based on the role and lesson. No AI calls or grading fees.</small>
  </section>;
}
