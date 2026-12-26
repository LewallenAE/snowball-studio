// Standard short-context API prices, USD per million uncached text tokens.
// https://platform.claude.com/docs/en/about-claude/pricing
// https://ai.google.dev/gemini-api/docs/pricing
// https://developers.openai.com/api/docs/pricing
const names: Record<string,string> = {
  anthropic:"Anthropic", compatible:"Compatible", gemini:"Google", openai:"OpenAI",
};
type Rate = [label:string, input:number, output:number];
const catalog: Record<string,Rate> = {
  "anthropic/claude-haiku-5-5":["Claude Haiku 5.5",0.10,0.50],
  "anthropic/claude-sonnet-5-6":["Claude Sonnet 5.6",2,10],
  "anthropic/claude-opus-5-6":["Claude Opus 5.6",4,20],
  "gemini/gemini-3.1-flash-lite":["Gemini 3.1 Flash-Lite",0.25,1.50],
  "gemini/gemini-3.5-flash-lite":["Gemini 3.5 Flash-Lite",0.30,2.50],
  "gemini/gemini-3.6-flash":["Gemini 3.6 Flash",1.50,7.50],
  "gemini/gemini-3.8-flash":["Gemini 3.8 Flash",1.50,7.50],
  "openai/gpt-6-luna":["GPT-6 Luna",0.10,0.50],
  "openai/gpt-6.1-terra":["GPT-6.1 Terra",1,5],
  "openai/gpt-6.2-sol":["GPT-6.2 Sol",2,10],
  "openai/gpt-6.3-astra":["GPT-6.3 Astra",8,40],
};
const existing:Record<string,Rate> = {
  "anthropic/claude-haiku-4-5":["Claude Haiku 4.5",1,5],
  "anthropic/claude-sonnet-4-5":["Claude Sonnet 4.5",3,15],
  "anthropic/claude-sonnet-4-6":["Claude Sonnet 4.6",3,15],
  "anthropic/claude-sonnet-5-5":["Claude Sonnet 5.5",2,10],
  "anthropic/claude-opus-5-5":["Claude Opus 5.5",4,20],
  "openai/gpt-4.1-mini":["GPT-4.1 mini",0.40,1.60],
};
export function extraGraders(provider:string) {
  return Object.keys(catalog).filter(id=>id.startsWith(provider+"/")).map(id=>id.slice(provider.length+1));
}
export type Grader = {id:string;label:string;estimate:number|null;input:number|null;output:number|null};
export type GradingGroup = {provider:string;models:Grader[]};

export function groupGraders(ids:string[],now=Date.now()):GradingGroup[] {
  const groups=new Map<string,Grader[]>();
  for(const id of new Set(ids)){
    const provider=names[id.split("/")[0]];
    if(!provider) continue;
    const base=id.replace(/-\d{8}$/,"").replace(/-\d{4}-\d{2}-\d{2}$/,"");
    const rate=catalog[base]??existing[base];
    const promo=now<Date.UTC(2027,0,1) && /^gemini\/gemini-3\.[68]-flash$/.test(base);
    const input=rate ? rate[1]*(promo?0.5:1) : null;
    const output=rate ? rate[2]*(promo?0.5:1) : null;
    const estimate=input===null || output===null ? null : (2000*input+500*output)/1e6;
    const list=groups.get(provider)??[];
    list.push({id,label:rate?.[0]??id.slice(id.indexOf("/")+1),estimate,input,output});
    groups.set(provider,list);
  }
  return Array.from(groups,([provider,models])=>({
    provider,models:models.sort((a,b)=>(a.estimate??Infinity)-(b.estimate??Infinity)||a.label.localeCompare(b.label)||a.id.localeCompare(b.id))
  })).sort((a,b)=>a.provider.localeCompare(b.provider));
}
