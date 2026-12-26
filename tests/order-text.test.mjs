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
