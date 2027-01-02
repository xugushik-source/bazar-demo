import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeVoiceInput,speechLocale,voiceInputWords,speechError,isAppleMobile} from '../public/voice-input.js';
class Fake {
 static rec;
 constructor(){Fake.rec=this;this.aborted=false}
 start(){}
 abort(){this.aborted=true}
}
const result=(text,isFinal=true)=>Object.assign([{transcript:text}],{isFinal});
const setup=opts=>{let states=[],texts=[];const voice=makeVoiceInput({R:Fake,locale:'hy-AM',onState:s=>states.push(s),onText:t=>texts.push(t),...opts});return {voice,states,texts}};
test('voice input starts once, reports actual listening, commits a final result and aborts mic',()=>{
 const {voice,states,texts}=setup();voice.start();const r=Fake.rec;
 assert.deepEqual(states,['starting']);assert.equal(r.continuous,false);assert.equal(r.lang,'hy-AM');voice.start();assert.equal(r,Fake.rec);
 r.onstart();r.onresult({results:[result('խնձոր')]});assert.deepEqual(texts,['խնձոր']);assert.deepEqual(states,['starting','listening','ready']);assert.equal(voice.active,false);assert.equal(r.aborted,true);
});
test('voice input handles interim result, stop, stale results, and permission error safely',()=>{
 const {voice,states,texts}=setup();voice.start();let r=Fake.rec;r.onresult({results:[result('პომიდორი',false)]});assert.deepEqual(texts,[]);voice.stop();assert.deepEqual(texts,['პომიდორი']);
 voice.start();r=Fake.rec;const delayed=r.onresult;voice.cancel();delayed({results:[result('старое')]});assert.deepEqual(texts,['პომიდორი']);assert.equal(states.at(-1),'idle');
 voice.start();r=Fake.rec;r.onerror({error:'not-allowed'});assert.equal(states.at(-1),'permission');assert.equal(voice.active,false);
 voice.start();Fake.rec.onerror({error:'language-not-supported'});assert.equal(states.at(-1),'language');
});
test('voice input handles an unavailable constructor and no-speech timeout without claiming recording',async()=>{
 const a=setup({R:null});a.voice.start();assert.deepEqual(a.states,['unsupported']);assert.equal(a.voice.active,false);
 const b=setup({timeout:5});b.voice.start();await new Promise(r=>setTimeout(r,20));assert.equal(b.states.at(-1),'empty');assert.equal(Fake.rec.aborted,true);
 const c=setup();c.voice.start();Fake.rec.onend();assert.equal(c.states.at(-1),'empty');
});
test('voice UI messages and languages for all catalogues and keyboard fallback',()=>{
 assert.deepEqual(['ru','hy','ka'].map(speechLocale),['ru-RU','hy-AM','ka-GE']);
 for(const l of ['ru','hy','ka'])for(const k of ['mic','stop','starting','listening','keyboard','fallback','unsupported','permission','language','network','empty','ios','ready'])assert.ok(voiceInputWords(l)[k]);
 assert.equal(speechError('network'),'network');assert.equal(isAppleMobile({platform:'MacIntel',maxTouchPoints:5}),true);
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.equal((app.match(/\$\{searchMic\(\)\}/g)||[]).length,2);
 assert.match(app,/onText:value=>\{if\(alive\(\)\)setCatalogSearch\(value\)\}/);
 assert.match(app,/initialWs===wsLink\(\)/);
 const order=fs.readFileSync(new URL('../public/customer-voice-order.js',import.meta.url),'utf8');
 assert.match(order,/data-voice="keyboard"/);assert.match(order,/else if\(a==='parse'\)\{voice.stop\(\);lines=parseOrderText/);
});

test('disabled customer voice ordering is removed without disabling typed search, voice search or owner manual dispatch',()=>{
 const app=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const worker=fs.readFileSync(new URL('../src/worker.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(app,/mountVoiceOrder|voiceWords|data-do="voice-order"/);
 assert.match(app,/id="search"/);assert.match(app,/id="section-search"/);
 assert.equal((app.match(/\$\{searchMic\(\)\}/g)||[]).length,2);
 assert.match(worker,/voice_order:false,manual_dispatch:!!user\?\.owner&&await manualDispatch\(db\)/);
});
