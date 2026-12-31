"use client";
import { useEffect, useRef, useState } from "react";
import { useTabDraft } from "./tab-drafts";
import { startPythonRun, type PythonResult } from "../lib/python-runner";
import { concepts } from "./dsa-data";

function Walkthrough({input}: {input?:string}) {
  const [pos, move] = useState(0);
  const stack:string[] = [];
  const frames = [{action:"Start with an empty stack", values:[] as string[]}];
  const pairs:Record<string,string> = {")":"(","]":"[","}":"{"};
  let failed = false;
  for (const token of input ?? ["9","8","pop","7","pop"]) {
    let action = "Push " + token;
    if (token === "pop") action = "Pop " + stack.pop();
    else if (pairs[token]) {
      const top = stack.pop();
      failed = top !== pairs[token];
      action = !top ? "No opener for " + token : failed ? top + " cannot close with " + token : "Match " + top + token + " and pop";
    } else stack.push(token);
    frames.push({action, values:[...stack]});
    if (failed) break;
  }
  if (input !== undefined) frames.push({action:failed ? "False · mismatch" : stack.length ? "False · unmatched opener" : "True · all pairs closed",values:stack});
  return <div className="walk">
    <div className="dsbar"><b>{input === undefined ? "Stack operations" : "Reference walkthrough"}</b>
      <span>{pos} / {frames.length-1}</span></div>
    {input !== undefined && <div className="tokens">{input ? [...input].map((s,i)=><code key={i} className={i===pos-1 && pos<frames.length-1 ? "now" : ""}>{s}</code>) : "Empty string"}</div>}
    <div className="dsbar" aria-live="polite"><div className="pile">{frames[pos].values.map((v,i)=><code key={i}>{v}</code>)}{!frames[pos].values.length && "Empty"}</div>
      <strong>{frames[pos].action}</strong></div>
    <div className="dsbar"><button disabled={!pos} onClick={()=>move(0)}>Reset</button>
      <button disabled={!pos} onClick={()=>move(pos-1)}>← Back</button>
      <button className="solid" disabled={pos===frames.length-1} onClick={()=>move(pos+1)}>Step →</button></div>
  </div>;
}

function literal(v:unknown) {
  return typeof v === "boolean" ? (v ? "True" : "False") : JSON.stringify(v);
}

type Language = "python" | "javascript";
export function Editor({id,lang,select,challenge,review,busy}:{challenge?:[unknown,unknown][];review?:(source:string)=>void;busy?:boolean;id:string;lang:Language;select:(value:string)=>void}) {
  const lesson = challenge ? {cases:challenge,python:"def solve(x):\n    pass",javascript:"function solve(x) {\n  \n}"} : concepts[id];
  const [draft,save,ready] = useTabDraft("dsa-editor",id,lang);
  const source = draft ? draft.slice(1) : lesson[lang];
  const [result,show] = useState<PythonResult>();
  const [status,set] = useState("");
  const [expanded,expand] = useState(false);
  const cancel = useRef<()=>void>(()=>{});
  const numbers = useRef<HTMLPreElement>(null);
  useEffect(()=>()=>cancel.current(),[]);
  function change(value:string) {
    save("="+value);
    show(undefined);
  }
  function run() {
    show(undefined);
    set(lang==="python" ? "Loading Python…" : "Starting…");
    const checks = lesson.cases.map(([x,y])=>"assert solve("+literal(x)+")"+(typeof y==="boolean"?" is ":" == ")+literal(y));
    cancel.current = startPythonRun({source,checks,anyPair:false, examples:lang==="javascript"?lesson.cases:undefined},
      ()=>set("Running…"), r=>{show(r);set("");});
  }
  return <section className={"dsbox"+(expanded?" dsfull":"")} onKeyDown={e=>{if(e.key==="Escape") expand(false)}}>
    <div className="dsbar">
      <b>solve.{lang==="python"?"py":"js"}</b>
      <select disabled={busy} aria-label="Implementation language" value={lang} onChange={e=>select(e.target.value)}>
        <option value="python">Python</option><option value="javascript">JavaScript</option>
      </select>
      <button onClick={()=>expand(!expanded)}>{expanded?"Exit full screen":"Full screen"}</button>
    </div>
    <div className="dsedit">
      <pre aria-hidden="true" ref={numbers}>{source.split("\n").map((_,i)=>i+1).join("\n")}</pre>
      <textarea spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" aria-label="Solution editor"
        readOnly={!ready||!!status||busy} value={source} maxLength={16000}
        style={{height:expanded?"58vh":Math.min(520,Math.max(205,source.split("\n").length*26+52))}}
        onScroll={e=>{if(numbers.current) numbers.current.scrollTop=e.currentTarget.scrollTop}}
        onChange={e=>change(e.target.value)} onKeyDown={e=>{
          if(busy) return;
          if((e.ctrlKey||e.metaKey)&&e.key==="Enter"&&ready&&!status){e.preventDefault();run()}
          if(e.key==="Tab"&&!e.shiftKey&&ready&&!status){
            e.preventDefault();
            const el=e.currentTarget, start=el.selectionStart, indent=lang==="python"?"    ":"  ";
            change(source.slice(0,start)+indent+source.slice(el.selectionEnd));
            requestAnimationFrame(()=>el.setSelectionRange(start+indent.length,start+indent.length));
          }
        }}/>
    </div>
    <div className="dsbar">
      {!challenge && <button disabled={!ready||!!status} onClick={()=>change(lang==="python"?"def solve(x):\n    pass":"function solve(x) {\n  \n}")}>Start blank</button>}
      <button disabled={!ready||!!status||busy} onClick={()=>change(lesson[lang])}>{challenge?"Reset code":"Restore example"}</button>
      {status ? <button onClick={()=>{cancel.current();set("")}}>Stop</button> :
        <button className="solid" disabled={!ready||busy} onClick={run}>▶ Run tests</button>}
    </div>
    {review && result && !result.error && result.cases.length===lesson.cases.length && result.cases.every(t=>t.passed) &&
      <div className="dsbar"><button className="solid" disabled={busy} onClick={()=>{expand(false);review(source)}}>Submit for review →</button></div>}
    <div role="status">{status}{result && <div className="dsresults">
      {result.error || <b>{result.cases.filter(t=>t.passed).length} / {lesson.cases.length} passed</b>}
      {result.cases.map((t,i)=><div key={i} className={t.passed?"pass":"miss"}>{t.passed?"✓":"×"} {t.test} → {t.error || t.actual}{!t.passed && " · expected "+t.expected}</div>)}
      {result.output && <pre>{result.output}</pre>}</div>}</div>
  </section>;
}

export function DsaLesson({id,next,advance,practice}:{practice:()=>void;id:string;next?:string;advance:()=>void}) {
  const [language,select] = useTabDraft("dsa-language");
  const [read,mark] = useTabDraft("dsa-read",id);
  const [index,pick] = useState(0);
  const lesson=concepts[id], parens=id==="pyParens";
  const [input,expected]=lesson.cases[index];
  return <article className="dslesson">
    <h1>{parens?"Stack overview":lesson.title}</h1>
    {parens && <>
      <h2>Fundamentals</h2>
      <p>A stack gives you the most recent item first. Push adds an item at the top. Pop removes that item and exposes the one below it. With a resizable array, both operations take constant time on average across a sequence of operations.</p>
      <Walkthrough/>
      <h2>Valid Parentheses</h2>
      <p>Think of each opener as unfinished work. In <code>{'{[ ]}'}</code> the square brackets must close before the braces. A stack keeps the next required match on top.</p>
    </>}
    <p>{lesson.body}</p>
    <div className="dsbar">{lesson.cases.map((_,i)=><button key={i} aria-pressed={index===i} onClick={()=>pick(i)}>{parens?["Nested","Mismatch","Empty","Extra closer","Unclosed"][i]:"Case "+(i+1)}</button>)}</div>
    <p>Input <code>{JSON.stringify(input)}</code> → Expected <code>{JSON.stringify(expected)}</code></p>
    {parens && <><Walkthrough key={index} input={String(input)}/><p>Each bracket is scanned once. With only openers, the stack holds the entire input. Time O(n) · Space O(n).</p></>}
    <h2>Implementation</h2>
    <Editor key={language} id={id} lang={language==="javascript"?"javascript":"python"} select={select}/>
    {parens && <p>Practice · <a href="https://leetcode.com/problems/decode-string/">Decode String</a> · <a href="https://leetcode.com/problems/longest-valid-parentheses/">Longest Valid Parentheses</a></p>}
    <div className="dsbar"><button aria-pressed={!!read} onClick={()=>mark(read?"":"1")}>{read?"✓ Read":"Mark as read"}</button>
      <button className="solid" onClick={practice}>Practice problems →</button>
      <button onClick={advance}>Next · {next ? concepts[next].title : "Unit Boss"} →</button></div>
  </article>;
}