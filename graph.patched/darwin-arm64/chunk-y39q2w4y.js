// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{uu}from"./chunk-9vf5ftvd.js";import{se}from"./chunk-tq1zwsdw.js";var m=2,u=2,b=36,C=30,D=4;function h(t,n){let o=Math.max(n,1),e=[];for(let s of t.split(`
`)){if(/^\s+\S/.test(s)){e.push(s);continue}let r=s.match(/\s*\S+/g);if(!r){e.push("");continue}let i="",a=0,g=!1;for(let p of r){let c=se(p);if(!g)i=p,a=c,g=!0;else if(a+c<=o)i+=p,a+=c;else{e.push(i);let d=p.replace(/^\s+/,"");i=d,a=se(d)}}e.push(i)}return e.join(`
`)}function f(t,n,o,e){let s=" ".repeat(m);if(!n)return s+t;let r=se(t);if(n.includes(`
`)){let c=r<=o?uu(" ",o-r+u):" ".repeat(u);return(s+t+c+n).replace(/\n/g,`
`+s)}let i=e-m-o-u;if(r<=o&&i>=C){let c=uu(" ",o-r+u),d=" ".repeat(m+o+u),S=h(n,i);return s+t+c+S.replace(/\n/g,`
`+d)}let a=" ".repeat(m+D),g=e-m-D,p=h(n,g);return s+t+`
`+a+p.replace(/\n/g,`
`+a)}function l(t,n,o){if(o.length===0)return;t.push(n,...o,"")}function E(t,n){let o=n.helpWidth||80,e=Math.min(n.padWidth(t,n),b),s=[`Usage: ${n.commandUsage(t)}`,""],r=n.commandDescription(t);if(r.length>0)s.push(h(r,o),"");return l(s,"Arguments:",n.visibleArguments(t).map((i)=>f(n.argumentTerm(i),n.argumentDescription(i),e,o))),l(s,"Options:",n.visibleOptions(t).map((i)=>f(n.optionTerm(i),n.optionDescription(i),e,o))),l(s,"Commands:",n.visibleCommands(t).map((i)=>f(n.subcommandTerm(i),n.subcommandDescription(i),e,o))),s.join(`
`)}function nSe(){let t=(n)=>n.long?.replace(/^--/,"")??n.short?.replace(/^-/,"")??"";return{sortSubcommands:!0,formatHelp:E,compareOptions:(n,o)=>t(n).localeCompare(t(o))}}
export{nSe};
