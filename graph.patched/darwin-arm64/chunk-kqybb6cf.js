// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{eoe,toe,Ec,Nv,zb,AO}from"./chunk-0sar3p2s.js";function n(){let e=Ec();if(e==="opus"&&eoe()&&!AO(Nv()))return{alias:"opus[1m]",name:"Opus 1M",multiplier:5};else if(e==="sonnet"&&toe()&&!AO(zb()))return{alias:"sonnet[1m]",name:"Sonnet 1M",multiplier:5};return null}function F8e(e){let t=n();if(!t)return null;switch(e){case"warning":return`/model ${t.alias}`;case"tip":return`Tip: You have access to ${t.name} with ${t.multiplier}x more context`;default:return null}}
export{F8e};
