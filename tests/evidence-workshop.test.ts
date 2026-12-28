import test from "node:test";
import assert from "node:assert/strict";
import {labs} from "../src/content/subject-labs";
import {evidenceGuide,checkFields} from "../src/content/evidence-guides";
import {reviewKey,reviewOnce,fingerprint,readReview} from "../src/lib/evidence-cache";

test("every graded item has a worked example and free completeness checks",()=>{
  for(const id of Object.keys(labs)) for(const subject of ["coding","healthcare"] as const){
    const guide=evidenceGuide(id,subject);
    assert.ok(guide.length>=2);
    assert.doesNotMatch(JSON.stringify(guide),/[«»]/);
    const answers=guide.map(row=>row.worked);
    assert.ok(checkFields(id,subject,answers).every(message=>!message),id+" "+subject);
    for(let i=0;i<answers.length;i++){
      const missing=answers.map((a,index)=>index===i?"":a);
      assert.ok(checkFields(id,subject,missing)[i]);
    }
  }
});

test("a policy alone is missing four handoff items",()=>{
  const notes=['Read the patient ID. Return only {"skill":"<next step>"}.'];
  assert.equal(checkFields("skills","healthcare",notes).filter(Boolean).length,4);
});

test("one request for a double click and reuse the latest matching review",async()=>{
  const key=reviewKey("demo","skills","coding","model");
  const hash=await fingerprint("submitted");
  let count=0;
  async function send(){
    count++;
    return {passed:false,model:"model",findings:"missing detail",nextStep:"revise"};
  }
  await Promise.all([reviewOnce(key,hash,send),reviewOnce(key,hash,send)]);
  await reviewOnce(key,await fingerprint(" submitted "),send);
  assert.equal(count,1);
  for(const other of [
    reviewKey("demo","skills","healthcare","model"),
    reviewKey("demo","skills","coding","other"),
    reviewKey("demo","09","coding","model"),
    reviewKey("other","skills","coding","model")
  ]) assert.equal(readReview(other,hash),undefined);
  await reviewOnce(key,await fingerprint("edited"),send);
  assert.equal(count,2);
});
