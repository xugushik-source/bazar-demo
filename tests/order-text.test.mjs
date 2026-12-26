import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOrderText,searchProducts,splitOrderLine,selectionFor} from '../public/order-text.js';
const p=(id,names,profile={mode:'WEIGHED',minimum_g:100,order_step_g:100})=>({id,names,profile,available:100});
const potatoes=p('p',{ru:'Картофель',hy:'Կարտոֆիլ',ka:'კარტოფილი'});
const cheese=p('c',{ru:'Сыр овечий',hy:'Ոչխարի պանիր',ka:'ცხვრის ყველი'});
const cheese2=p('c2',{ru:'Сыр сулугуни',hy:'Սուլուգունի պանիր',ka:'სულგუნი'});
const bread=p('b',{ru:'Лаваш',hy:'Լավաշ',ka:'ლავაში'},{mode:'EACH'});
const all=[potatoes,cheese,cheese2,bread];
test('partial names, synonyms, one typo, and all three languages',()=>{
 for(const q of ['карто','картошка','картофелб','կարտոֆիլ','კარტოფილი'])assert.equal(searchProducts(all,q)[0]?.id,'p');
 assert.equal(searchProducts(all,'сыр').length,2);
});
test('parses mixed languages and decimals without service',()=>{
 const rows=parseOrderText('2 կգ կարտոֆիլ; картофель 0,5 кг\n3 լаваш\n500 გრამი ცხვრის ყველი\nадрес улица',all);
 assert.equal(rows.length,5);assert.deepEqual(rows[0].selection,{grams:2000});assert.deepEqual(rows[1].selection,{grams:500});assert.deepEqual(rows[3].selection,{grams:500});assert.equal(rows[4].selection,null);
});
test('ambiguous names, invalid quantities and whole-weight remain manual',()=>{
 const [r]=parseOrderText('1 кг сыр',all);assert.equal(r.chosen,null);assert.equal(r.choices.length,2);
 assert.equal(selectionFor(potatoes,0.55,'kg'),null);assert.equal(selectionFor(potatoes,2,null),null);
 assert.equal(selectionFor(bread,2,'kg'),null);assert.deepEqual(selectionFor(bread,3,null),{count:3});
 assert.equal(selectionFor(p('w',{}, {mode:'WHOLE_BY_WEIGHT'}),1,'count'),null);
 assert.deepEqual(splitOrderLine('сыр 500 г'),{query:'сыр',amount:500,unit:'g'});
});

test('natural Russian dictation handles inflections, conjunction and half a kilo without selecting a jar',async()=>{
 const {spokenOrderText}=await import('../public/customer-voice-order.js');
 const demo=(id,ru,mode)=>({id,names:{ru},available:100000,profile:mode==='WEIGHED'?{mode,minimum_g:1,order_step_g:1}:{mode}});
 const apple=demo('apple','Яблоки красные','WEIGHED'),tomato=demo('tomato','Помидоры свежие','WEIGHED'),jar=demo('jar','Помидоры маринованные','EACH');
 const rows=parseOrderText(spokenOrderText('два килограмма яблок и полкило помидоров'),[apple,tomato,jar]);
 assert.equal(rows.length,2);assert.equal(rows[0].amount,2);assert.equal(rows[0].unit,'kg');assert.equal(rows[0].choices[0].id,'apple');assert.equal(rows[1].unit,'g');assert.equal(rows[1].amount,500);assert.deepEqual(rows[1].choices.map(p=>p.id),['tomato']);
 const grams=parseOrderText('500 граммов помидоров',[tomato,jar]);assert.equal(grams[0].unit,'g');assert.deepEqual(grams[0].choices.map(p=>p.id),['tomato']);
});

test('Armenian and Georgian typed and dictated two-product orders use the shared parser',async()=>{
 const {spokenOrderText}=await import('../public/customer-voice-order.js');
 const apple=p('apple',{ru:'Яблоки',hy:'Խնձոր',ka:'ვაშლი'});
 const tomato=p('tomato',{ru:'Помидоры',hy:'Լոլիկ',ka:'პომიდორი'});
 const jar=p('jar',{ru:'Помидоры маринованные',hy:'Մարինացված լոլիկ',ka:'დამარინადებული პომიდორი'},{mode:'EACH'});
 const phrases=[
  'два килограмма яблок и полкило помидоров',
  'երկու կիլոգրամ խնձոր և կես կիլոգրամ լոլիկ',
  'երկու կիլոգրամ խնձոր եւ կես կիլո լոլիկ',
  'ორი კილოგრამი ვაშლი და ნახევარი კილოგრამი პომიდორი',
  '2 կգ խնձոր և 500 գ լոլիկ',
  '2 կգ խնձոր եւ 500 գ լոլիկ',
  '2 კგ ვაშლი და 500 გ პომიდორი',
  '2 კგ ვაშლი და 500 გრ პომიდორი',
  '2 կգ խնձոր և 0,5 կգ լոլիկ'
 ];
 for(const phrase of phrases){
  for(const input of [phrase,spokenOrderText(phrase)]){
   const rows=parseOrderText(input,[apple,tomato,jar]);
   assert.equal(rows.length,2,phrase);
   assert.deepEqual(rows.map(r=>r.chosen?.id),['apple','tomato'],phrase);
   assert.deepEqual(rows.map(r=>r.selection),[{grams:2000},{grams:500}],phrase);
  }
 }
 const [unquantified]=parseOrderText('լոլիկ',[tomato]);
 assert.equal(unquantified.selection,null);
});
