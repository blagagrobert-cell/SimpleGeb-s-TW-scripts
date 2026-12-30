    // localStorage is origin-scoped. Both editions use one list of player IDs
    // per world and viewer, independent of rankings and the current village.
    function createFavorites(window,world,onChange) {
        const valid=id=>typeof id==='string'&&/^[1-9]\d{0,29}$/.test(id);
        const asId=id=>Number.isSafeInteger(id)?String(id):id;
        const viewer=asId(window.game_data?.player?.id),initialWorld=window.game_data?.world;
        let href=window.location.href;
        const page=new URL(href),sitter=page.searchParams.get('t');
        const expected=/^[a-z0-9_-]{1,40}$/i.test(initialWorld||'')?initialWorld:page.hostname;
        const key='sg-combined-records:favorites:v1:'+world+':'+viewer;
        let storage,disposed=false,ids=new Set();
        function stopSync(){
            storage=null;
            window.removeEventListener('storage',sync);
        }
        function dispose(){
            disposed=true;
            ids.clear();
            stopSync();
        }
        function active(){
            if(disposed)return false;
            if(window.game_data?.world!==initialWorld||asId(window.game_data?.player?.id)!==viewer)dispose();
            if(href!==window.location.href){
                href=window.location.href;
                const current=new URL(href);
                if(current.origin!==page.origin||current.searchParams.get('t')!==sitter)dispose();
            }
            return !disposed;
        }
        function read(){
            let raw;
            try{raw=storage.getItem(key);}
            catch{stopSync();return;}
            let values;
            try{values=raw&&JSON.parse(raw);}catch{/* Ignore malformed preferences. */}
            ids=new Set(Array.isArray(values)?values.filter(valid):[]);
        }
        function sync(event){
            if(!storage||(event.key!==null&&event.key!==key)||!active())return;
            // Delayed notifications may describe an already superseded list.
            const before=ids;
            read();
            if(!storage||ids.size!==before.size||[...ids].some(id=>!before.has(id)))onChange?.();
        }
        function toggle(value){
            const id=asId(value);
            if(!active()||!valid(id))return false;
            // Preserve the intent of the visible star and any other players
            // added in a second tab before its storage event reached this one.
            const add=!ids.has(id);
            if(storage)read();
            if(add)ids.add(id);else ids.delete(id);
            if(storage){
                try{
                    if(ids.size)storage.setItem(key,JSON.stringify([...ids]));
                    else storage.removeItem(key);
                }catch{stopSync();}
            }
            return add;
        }
        if(valid(viewer)&&world===expected&&sitter===null&&/^https?:$/.test(page.protocol)){
            try{storage=window.localStorage;}catch{/* The panel can still use its own list. */}
            if(storage)read();
            if(storage)window.addEventListener('storage',sync);
        }
        return {
            has:id=>active()&&ids.has(asId(id)),
            ids:()=>active()?[...ids]:[],
            memoryOnly:()=>!active()||!storage,
            toggle,dispose
        };
    }
