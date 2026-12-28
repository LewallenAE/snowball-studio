import test from "node:test";
import assert from "node:assert/strict";
import {agentOrder} from "../src/content/engineering-paths";
import {interviewFor,interviewers} from "../src/content/interview-questions";

test("each lesson has at least five distinct questions per interviewer and subject",()=>{
  for(const subject of ["healthcare","coding"] as const){
    const seen=new Set<string>();
    for(const id of agentOrder){
      const lesson=interviewFor(id,subject);
      assert.doesNotMatch(JSON.stringify(lesson),/[«»]/);
      assert.ok(lesson.focus.length>30,id);
      for(const role of interviewers){
        assert.ok(lesson.questions.filter(q=>q.role===role).length>=5,id+" "+role);
      }
      for(const {question,guide} of lesson.questions){
        assert.match(question,/\?$/);
        assert.ok(guide.trim().length>=24,id+" "+question);
        assert.ok(!seen.has(question),question);
        seen.add(question);
      }
    }
  }
});

test("subject selection changes the scenario and questions in every lesson",()=>{
  for(const id of agentOrder){
    const a=interviewFor(id,"healthcare"), b=interviewFor(id,"coding");
    assert.notEqual(a.focus,b.focus,id);
    for(const role of interviewers){
      const prompts=(lesson:typeof a)=>lesson.questions.filter(q=>q.role===role).map(q=>q.question);
      assert.notDeepEqual(prompts(a),prompts(b),id+" "+role);
    }
  }
});
