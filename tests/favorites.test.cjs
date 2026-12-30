'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {createFavorites}=require('../scripts/combined-records.js');
const base='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const key='sg-combined-records:favorites:v1:en1:42';

function page(t,{url=base,world='en1',id=42,storage}={}){
    const {window:w}=new JSDOM('',{url});
    t.after(()=>w.close());
    w.game_data={world,player:{id,name:'Private name'}};
    if(storage)Object.defineProperty(w,'localStorage',{value:storage});
    const open=changed=>createFavorites(w,world,changed);
    const notify=(name=key,value=null)=>w.dispatchEvent(new w.StorageEvent('storage',{key:name,newValue:value}));
    return {w,open,notify};
}

test('favorites store only canonical player IDs on explicit changes and restore across launches',t=>{
    const f=page(t),storage=f.w.localStorage;
    let changes=0;
    const fav=f.open(()=>changes++);
    assert.equal(storage.length,0);
    assert.equal(fav.memoryOnly(),false);
    assert.equal(fav.toggle('9007199254740993'),true);
    assert.equal(fav.toggle(7),true);
    assert.equal(fav.has('7'),true);
    assert.equal(storage.length,1);
    assert.deepEqual(JSON.parse(storage.getItem(key)),['9007199254740993','7']);
    fav.ids().pop();
    assert.equal(fav.has('7'),true);
    fav.dispose();
    f.w.history.replaceState({},'',base.replace('village=7','village=8'));
    const next=f.open();
    assert.deepEqual(next.ids(),['9007199254740993','7']);
    assert.equal(next.toggle('7'),false);
    assert.deepEqual(f.open().ids(),['9007199254740993']);
    assert.equal(next.toggle('9007199254740993'),false);
    assert.equal(storage.getItem(key),null);
    assert.deepEqual(f.open().ids(),[]);
    assert.equal(changes,0);
});

test('missing IDs, sitting and mismatched worlds never touch persistent favorites',t=>{
    for(const options of [{id:0},{id:null},{id:'invalid'},{id:Number.MAX_SAFE_INTEGER+1},{url:base+'&t=42'},{url:base+'&t='},{world:'en2'}]){
        const {w}=page(t,options);
        let reads=0;
        Object.defineProperty(w,'localStorage',{get(){reads++;throw Error('Storage accessed');}});
        const fav=createFavorites(w,'en1');
        assert.equal(fav.memoryOnly(),true);
        assert.equal(fav.toggle('99'),true);
        assert.deepEqual(fav.ids(),['99']);
        assert.equal(reads,0);
    }
});

test('world, origin and viewer are independent and an expired panel cannot reuse an old list',t=>{
    for(const change of [f=>{f.w.game_data.player.id=43;},f=>{f.w.game_data.world='en2';},
        f=>{f.w.history.replaceState({},'',base+'&t=71');}]){
        const f=page(t),storage=f.w.localStorage,fav=f.open();
        fav.toggle('1');
        assert.deepEqual(page(t,{storage,id:43}).open().ids(),[]);
        assert.deepEqual(page(t,{storage,world:'en2'}).open().ids(),[]);
        assert.deepEqual(page(t,{url:base.replace('world.invalid','other.invalid')}).open().ids(),[]);
        change(f);
        assert.equal(fav.has('1'),false);
        assert.deepEqual(fav.ids(),[]);
        assert.equal(fav.toggle('2'),false);
        assert.equal(fav.memoryOnly(),true);
        f.w.game_data.player.id=42;f.w.game_data.world='en1';f.w.history.replaceState({},'',base);
        assert.deepEqual(fav.ids(),[]);
        assert.deepEqual(f.open().ids(),['1']);
    }
});

test('tab updates use current storage and local clicks preserve unseen changes from a peer',t=>{
    const first=page(t),storage=first.w.localStorage,second=page(t,{storage});
    const a=first.open();
    let changes=0;
    const b=second.open(()=>changes++);
    a.toggle('1');second.notify('unrelated');assert.equal(changes,0);
    second.notify(key,'["88"]');
    assert.deepEqual(b.ids(),['1']);
    assert.equal(changes,1);
    second.notify();assert.equal(changes,1);
    a.toggle('2');assert.equal(b.toggle('2'),true,'a second click on an empty star must not remove it');
    a.toggle('3');b.toggle('4');
    assert.deepEqual(JSON.parse(storage.getItem(key)),['1','2','3','4']);
    assert.equal(changes,1);
    storage.clear();second.notify(null);
    assert.deepEqual(b.ids(),[]);assert.equal(changes,2);
    b.dispose();a.toggle('5');second.notify();assert.equal(changes,2);
});

test('blocked storage and a failed write preserve unsaved choices only in this panel',t=>{
    for(const denied of ['open','write']){
        const f=page(t);
        const storage=f.w.localStorage;storage.setItem(key,'["3"]');
        if(denied==='open')Object.defineProperty(f.w,'localStorage',{get(){throw Error('Denied');}});
        else Object.defineProperty(f.w,'localStorage',{value:{
            getItem:name=>storage.getItem(name),setItem(){throw Error('Quota');}
        }});
        const fav=f.open();
        fav.toggle('4');f.notify();fav.toggle('5');
        assert.equal(fav.memoryOnly(),true);
        assert.deepEqual(fav.ids(),denied==='open'?['4','5']:['3','4','5']);
        assert.equal(storage.getItem(key),'["3"]');
    }
});

test('corrupt lists and invalid IDs cannot create a favorite or trigger a write',t=>{
    const f=page(t),storage=f.w.localStorage;
    for(const raw of ['{','{"id":"7"}','[null,0,"02",{},false,"x"]']){
        storage.setItem(key,raw);
        const fav=f.open();
        assert.deepEqual(fav.ids(),[]);
        for(const id of [null,undefined,0,-1,'',true,{},['7'],'01','10x','1'.repeat(31),Number.MAX_SAFE_INTEGER+1]){
            assert.equal(fav.toggle(id),false);
            assert.equal(fav.has(id),false);
        }
        assert.equal(storage.getItem(key),raw);
        fav.dispose();
    }
});
