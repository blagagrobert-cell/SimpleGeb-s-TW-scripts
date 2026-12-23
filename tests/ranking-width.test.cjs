'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('./fixtures/isolated-panel.cjs');

test('wide rankings use the space around the game and refit when only the viewport shrinks',async t=>{
    const url='https://world.invalid/game.php?screen=ranking&mode=in_a_day';
    const {window:w}=new JSDOM('<div id="content_value" style="width:940px;margin:auto;overflow-x:visible"></div>',{url});
    t.after(()=>w.close());
    const root=w.document.documentElement,host=w.document.getElementById('content_value');
    const originalStyle=host.getAttribute('style'),hostWidth=940,tableWidth=1120;
    let viewport=1500;
    Object.defineProperty(root,'clientWidth',{get:()=>viewport});
    const observers=new Map();
    w.ResizeObserver=class{
        constructor(callback){this.callback=callback;}
        observe(target){observers.set(target,this.callback);}
        disconnect(){for(const [target,callback] of observers)if(callback===this.callback)observers.delete(target);}
    };
    // jsdom has no layout engine. Model the centered host and the panel's
    // horizontal margins, allowing 18px for its padding and borders.
    const element=w.HTMLElement.prototype,rect=element.getBoundingClientRect;
    element.getBoundingClientRect=function(){
        if(this!==host&&this.id!=='sg-combined-records')return rect.call(this);
        const gap=Math.max(0,(viewport-hostWidth)/2);
        const left=gap+(parseFloat(this.style.marginLeft)||0);
        const natural=this.style.width==='100%'?left+hostWidth:gap+hostWidth-(parseFloat(this.style.marginRight)||0);
        const right=Math.min(natural,left+(parseFloat(this.style.maxWidth)||Infinity));
        return {left,right,width:right-left};
    };
    Object.defineProperties(element,{
        clientWidth:{configurable:true,get(){
            if(this.dataset.role==='ranking-scroll')return this.closest('section').getBoundingClientRect().width-18;
            return this.getBoundingClientRect().width;
        }},
        scrollWidth:{configurable:true,get(){
            return this.dataset.role==='ranking-scroll'?Math.max(tableWidth,this.clientWidth):this.clientWidth;
        }}
    });
    const row={id:'1',name:'Player',tribe:null,scavenge:123,loot:10,total:133,villages:1};
    mount(w,{read:async()=>({rows:[row],loadedAt:Date.now()})});
    await new Promise(resolve=>setImmediate(resolve));
    const panel=host.querySelector('#sg-combined-records'),wrapper=panel.querySelector('[data-role=ranking-scroll]');
    const table=wrapper.querySelector('[data-role=ranking-table]');
    const checkBounds=()=>{
        const {left,right}=panel.getBoundingClientRect();
        assert.ok(left>=0&&right<=viewport,'the panel stays inside the viewport');
        assert.equal(host.getAttribute('style'),originalStyle);
    };
    assert.ok(wrapper.clientWidth>=tableWidth,'the full table fits before wrapping or stacking');
    assert.equal(table.dataset.fit,undefined);
    checkBounds();

    // The host and wrapper have not resized yet. A document resize alone
    // must release the extra space before either edge leaves the viewport.
    viewport=980;
    observers.get(root)?.([{target:root,contentRect:{width:viewport}}]);
    checkBounds();
    assert.ok(wrapper.clientWidth<tableWidth);
    assert.ok(table.dataset.fit,'the narrower layout falls back to a responsive table');

    // Zooming in can make the native host itself wider than the viewport.
    viewport=790;
    observers.get(root)();
    checkBounds();
    viewport=1500;
    observers.get(root)();
    checkBounds();
    assert.ok(wrapper.clientWidth>=tableWidth);
    panel.querySelector('[data-action=close]').click();
    assert.equal(observers.size,0);
});
