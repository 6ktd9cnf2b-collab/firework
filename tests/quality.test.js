import test from 'node:test';
import assert from 'node:assert/strict';
import { detail, budget, tailPoints } from '../src/quality.js';

test('Profiles preserve every strand and reserve enough for 40 ascent trails',()=>{
  for(let n=1;n<=40;n++){
    const high=detail({quality:'high'},n);
    for(const quality of ['high','balanced']){
      const {strands,samples}=detail({quality},n);
      assert.equal(strands,high.strands);
      assert.ok(samples>=32 && samples<=96);
      assert.ok((samples*strands+tailPoints)*n <= budget({quality}).particles);
      assert.ok(samples*strands<=410*96);
    }
  }
});
