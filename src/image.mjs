// GPT image adapter (server-only). Off unless IMAGE_ENABLED=1 AND OPENAI_API_KEY AND AI_IMAGE_MODEL are set,
// so no paid image call happens by accident. The browser never sees the key.
const config=(env=process.env)=>({
 key:env.OPENAI_API_KEY,
 model:env.AI_IMAGE_MODEL,
 base:(env.AI_IMAGE_BASE_URL||'https://api.openai.com/v1').replace(/\/$/,''),
 enabled:env.IMAGE_ENABLED==='1',
});
export const imageEnabled=(env)=>{const c=config(env);return Boolean(c.enabled&&c.key&&c.model)};
// Game art style: its own, NOT Moments' watercolor. Approved direction in docs/GAME_DESIGN.md
// ("premium cinematic dimensional stylized realism"). Prepended to every prompt.
export const GAME_STYLE='Premium cinematic dimensional stylized realism: natural anatomy, expressive faces, tactile fabric and skin detail, believable lighting. Not watercolor, not painterly, not flat.';
// Quality is the cost lever. Default 'low' (cheapest); Moments uses 'high' for likeness, which the game does not need.
export const IMAGE_QUALITY=(env=process.env)=>env.IMAGE_QUALITY||'low';
// Returns base64 PNG data, or null when image generation is off.
export async function generateImage(prompt,env=process.env,{size='1024x1024'}={}){
 if(!imageEnabled(env))return null;
 const c=config(env);
 const response=await fetch(c.base+'/images/generations',{
  method:'POST',
  headers:{'content-type':'application/json',authorization:'Bearer '+c.key},
  body:JSON.stringify({model:c.model,prompt:GAME_STYLE+' '+prompt,size,quality:IMAGE_QUALITY(env),n:1}),
  signal:AbortSignal.timeout(60000),
 });
 if(!response.ok)throw new Error('Image provider returned '+response.status);
 const json=await response.json();
 const b64=json.data?.[0]?.b64_json;
 if(typeof b64!=='string')throw new Error('Invalid image response');
 return b64;
}
