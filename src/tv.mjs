// A TV with nothing on it yet. The TV page shows four letters; a phone in a game types them (or scans the QR) and the TV becomes that
// game's main screen. The TV only ever gets the shared view that anyone with the game's code can already open: pairing saves the typing.
const LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ',KEEP=20*60*1000;
export function tvPairs(now=()=>Date.now()){
 const open=new Map(),sweep=()=>{for(const [k,v] of open)if(now()-v.at>KEEP)open.delete(k)};
 return {
  create(rnd=Math.random){sweep();let code;do{code=Array.from({length:4},()=>LETTERS[Math.floor(rnd()*LETTERS.length)]).join('')}while(open.has(code));open.set(code,{room:null,at:now()});return code},
  get(code){sweep();const v=open.get(String(code||'').toUpperCase());return v?{room:v.room}:null},
  set(code,room){sweep();const v=open.get(String(code||'').toUpperCase());if(!v||!/^[A-F0-9]{6}$/.test(String(room||'').toUpperCase()))return false;v.room=String(room).toUpperCase();v.at=now();return true}
 };
}
