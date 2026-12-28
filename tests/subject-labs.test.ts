import test from "node:test";
import assert from "node:assert/strict";
import {paths, topics} from "../src/content/engineering-paths";
import {labs} from "../src/content/subject-labs";

test("one RL course serves both subject variants", () => {
  const ids = paths.filter(p=>p.group==="RL Environments & Eval Engineering").flatMap(p=>p.ids);
  assert.equal(ids.length,18);
  assert.deepEqual([...ids].sort(), Object.keys(labs).sort());
  for(const id of ids) {
    const lab=labs[id];
    assert.ok(topics[id].tasks.some(t=>t.id===lab.read && t.url),id);
    assert.notEqual(lab.healthcare.task,lab.coding.task,id);
    for(const v of [lab.healthcare,lab.coding]) {
      assert.ok(v.checks.length>=4 && v.bridge && v.walk && v.apply,id);
      assert.notEqual(v.code.replace(...lab.bug),v.code,id);
      for(const [,url] of v.links) assert.equal(new URL(url).protocol,"https:");
    }
  }
});
