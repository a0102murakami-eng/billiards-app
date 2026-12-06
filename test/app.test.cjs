const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const html=fs.readFileSync('index.html','utf8');
const script=fs.readFileSync('script.js','utf8');
const key='billiards-notebook-v1';
function app(data){
 const dom=new JSDOM(html,{url:'https://test.invalid',runScripts:'outside-only'});
 const w=dom.window; w.confirm=()=>true;
 if(data!==undefined) w.localStorage.setItem(key,data);
 w.TextEncoder=TextEncoder; w.eval(fs.readFileSync("data.js","utf8")); w.eval(script);
 return {w,d:w.document,close:()=>w.close()};
}
function pointer(w,el,type,x,y){el.dispatchEvent(new w.MouseEvent(type,{bubbles:true,button:0,clientX:x,clientY:y}));}
function geometry(table,width){Object.defineProperties(table,{clientWidth:{value:width,configurable:true},clientHeight:{value:width/2,configurable:true},clientLeft:{value:0},clientTop:{value:0}});table.getBoundingClientRect=()=>({left:0,top:0,width,height:width/2});}
test('3 spots and exactly 18 non-interactive sights',()=>{const a=app();try{assert.equal(a.d.querySelectorAll('.spot').length,3);assert.equal(a.d.querySelectorAll('.rail-sight').length,18);assert.equal(a.d.querySelector('.table-markings').getAttribute('aria-hidden'),'true');for(const side of ['top','bottom'])assert.deepEqual([...a.d.querySelectorAll('.sight-'+side)].map(e=>e.style.getPropertyValue('--position')),['12.5%','25%','37.5%','62.5%','75%','87.5%']);for(const side of ['left','right'])assert.equal(a.d.querySelectorAll('.sight-'+side).length,3);}finally{a.close();}});
for(const width of [280,700,1100])test(`placement and dragging at playfield width ${width}`,()=>{const a=app();try{const t=a.d.getElementById('table');geometry(t,width);a.d.querySelector('.palette-item').click();pointer(a.w,t,'pointerdown',width*.25,width*.25);const b=t.querySelector('.table-ball');assert.equal(b.style.left,'25%');assert.equal(b.style.top,'50%');b.setPointerCapture=()=>{};pointer(a.w,b,'pointerdown',width*.25,width*.25);pointer(a.w,b,'pointermove',width*.75,width*.25);pointer(a.w,b,'pointerup',width*.75,width*.25);assert.equal(b.style.left,'75%');assert.equal(b.style.top,'50%');a.d.getElementById('delete-ball').click();assert.equal(t.querySelectorAll('.table-ball').length,0);}finally{a.close();}});
const record={id:'existing',title:'練習',memo:'既存メモ',date:'2026-12-01T00:00:00Z',balls:[{n:1,x:.75,y:.25}]};
test('old records load unchanged; memo and new save survive reload',()=>{const raw=JSON.stringify([record]);const a=app(raw);let saved;try{assert.equal(a.w.localStorage.getItem(key),raw);a.d.querySelector('.saved-actions button').click();assert.equal(a.d.getElementById('memo').value,'既存メモ');assert.equal(a.d.querySelector('.table-ball').style.left,'75%');a.d.getElementById('memo').value='追加メモ';a.d.getElementById('save-form').dispatchEvent(new a.w.Event('submit',{cancelable:true}));saved=a.w.localStorage.getItem(key);const records=JSON.parse(saved);assert.equal(records.length,2);assert.deepEqual(records[1],record);assert.equal(records[0].memo,'追加メモ');}finally{a.close();}const b=app(saved);try{assert.equal(b.d.querySelectorAll('.saved-item').length,2);}finally{b.close();}});
test('invalid storage is preserved and cannot be overwritten',()=>{const a=app('{broken');try{a.d.getElementById('save-form').dispatchEvent(new a.w.Event('submit',{cancelable:true}));assert.equal(a.w.localStorage.getItem(key),'{broken');}finally{a.close();}});
test('keyboard movement, overlap rejection and selected ball removal',()=>{const a=app();try{const t=a.d.getElementById('table');geometry(t,1000);a.d.querySelector('.palette-item').click();pointer(a.w,t,'pointerdown',250,250);a.d.querySelectorAll('.palette-item')[1].click();pointer(a.w,t,'pointerdown',250,250);assert.equal(t.querySelectorAll('.table-ball').length,1);const b=t.querySelector('.table-ball');b.dispatchEvent(new a.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(b.style.left,'25.5%');b.dispatchEvent(new a.w.KeyboardEvent('keydown',{key:'Delete',bubbles:true}));assert.equal(t.querySelectorAll('.table-ball').length,0);}finally{a.close();}});
test('responsive markings use the same playfield box and do not intercept input',()=>{const css=fs.readFileSync('style.css','utf8');assert.match(css,/#table\s*\{[^}]*box-sizing:\s*content-box[^}]*aspect-ratio:\s*2\s*\/\s*1/s);assert.match(css,/\.table-markings\s*\{[^}]*inset:\s*0[^}]*pointer-events:\s*none/s);assert.match(css,/\.head-spot\s*\{\s*left:\s*25%/);assert.match(css,/\.center-spot\s*\{\s*left:\s*50%/);assert.match(css,/\.foot-spot\s*\{\s*left:\s*75%/);});


test('rapid repeated save clicks do not create duplicate records; changed memo still saves',()=>{
 const a=app();try{const form=a.d.getElementById('save-form');form.dispatchEvent(new a.w.Event('submit',{cancelable:true}));form.dispatchEvent(new a.w.Event('submit',{cancelable:true}));assert.equal(JSON.parse(a.w.localStorage.getItem(key)).length,1);a.d.getElementById('memo').value='別の内容';form.dispatchEvent(new a.w.Event('submit',{cancelable:true}));assert.equal(JSON.parse(a.w.localStorage.getItem(key)).length,2);}finally{a.close();}
});
