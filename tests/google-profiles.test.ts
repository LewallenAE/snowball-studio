import test from "node:test";
import assert from "node:assert/strict";
import {ask} from "../src/lib/instructor";
import {profile, profiles} from "../src/lib/providers";
import {extraGraders, groupGraders} from "../src/lib/grading-models";

test("Google aliases yield the same grouped choices and send the key only to Gemini", async t => {
  const original = process.env;
  const fetchBefore = global.fetch;
  t.after(()=>{process.env=original; global.fetch=fetchBefore});
  const expected = extraGraders("gemini").map(name=>"gemini/"+name);
  assert.ok(expected.length>=4);
  process.env={NODE_ENV:"test",LLM_PROVIDER:"google"};
  assert.deepEqual(profiles(true),[]);
  for (const key of ["Google_AI_Snowball_Studio","GEMINI_API_KEY","GOOGLE_API_KEY","GOOGLE_GENERATIVE_AI_API_KEY"]) {
    process.env={NODE_ENV:"test",LLM_PROVIDER:"google",[key]:"test-secret"};
    for(const grading of [false,true]){
      const ids = profiles(grading).map(p=>p.id);
      assert.deepEqual(ids,expected);
      const groups=groupGraders(ids);
      assert.equal(groups[0].provider,"Google");
      const costs=groups[0].models.map(model=>model.estimate);
      assert.deepEqual(costs,[...costs].sort((a,b)=>Number(a)-Number(b)));
      assert.ok(!JSON.stringify(groups).includes("test-secret"));
      global.fetch=async (url,init)=>{
        assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/models/"+profile().model+":generateContent");
        assert.equal(new Headers(init?.headers).get("x-goog-api-key"),"test-secret");
        assert.ok(!String(init?.body).includes("test-secret"));
        return Response.json({candidates:[{content:{parts:[{text:'{"ok":true}'}]}}]});
      };
      assert.equal((await ask("test",expected[0],false,[],{grading})).data.ok,true);
    }
  }
  process.env={NODE_ENV:"test",GEMINI_API_KEY:"preferred",GOOGLE_API_KEY:"fallback",GEMINI_MODELS:"only,only"};
  assert.deepEqual(profiles().map(p=>p.model),["only"]);
  assert.equal(profile("gemini/only").key,"preferred");
});
