// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Er}from"./chunk-2ga4c95m.js";import{d,Y}from"./chunk-dw4qt6hy.js";import{t}from"./chunk-6h7haswc.js";import{SIe,po}from"./chunk-m7z4zq52.js";import{CSt,i0t,R2e}from"./chunk-7hy62wam.js";import{zN}from"./chunk-j1gjxsfk.js";import{Wae}from"./chunk-cy5442w0.js";var I=["set_up","gh_installed","path_search_failed","essential_traffic_only","third_party_provider","relay_leaves_github_out","github_tools_denied","offer_set_aside","still_trying","failed"];var DXi={set_up:"set up: the session's gh is Claude Code's built-in `gh api`",gh_installed:"not set up: a gh is installed on the session's PATH, and is left alone",path_search_failed:"not set up: the search of the session's PATH for an installed gh failed or took too long. Claude Code's debug log for the session may say more (claude-code-debug.txt; the operator guide says where it lies and how long it is kept)",essential_traffic_only:"not set up: the session's settings disable nonessential traffic (CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC in a settings file, or in your organization's server-managed settings)",third_party_provider:"not set up: the session's model provider is not Anthropic's own API (CLAUDE_CODE_USE_BEDROCK, another provider's switch or a gateway), and the built-in gh sends its requests to Anthropic",relay_leaves_github_out:"not set up: this environment's selective relay does not carry GitHub's API host, which the built-in gh needs",github_tools_denied:"not set up: the session's settings restrict Claude's GitHub tools, and it is offered by default only (--use-anthropic-gh true sets it up all the same)",offer_set_aside:"not set up: the session's own environment or settings made Claude Code turn the offer down (CLAUDE_CODE_CHILD_SESSION, or a variable of its GitHub proxy, from the server or a settings file)",still_trying:"not set up yet: the first try failed, usually because Anthropic's certificate for the built-in gh's connection could not be fetched from api.anthropic.com. Claude Code keeps trying while the session runs, and what it then says comes here as a later report",failed:"not set up: Claude Code began to set it up and stopped. Claude Code's debug log for the session may say more (claude-code-debug.txt; the operator guide says where it lies and how long it is kept)"};function E(e){return e==="unknown"?"Claude Code reported a result that this runner does not recognize, most likely because Claude Code is newer than the runner (update the runner to read it). Claude Code's debug log for the session may say more (claude-code-debug.txt; the operator guide says where it lies and how long it is kept)":DXi[e]}function MGl(e){return"[built-in gh] "+e}function R(e){if(!/^\[built-in gh\] [a-z_]{1,40}$/.test(e))return;return I.find((n)=>e==="[built-in gh] "+n)??"unknown"}function DGl(){let e,n=new Set;return{wordsFor(a){let r=R(a);if(r===void 0)return;if(e===void 0)return e=r,E(r);if(e!=="still_trying"||r==="still_trying"||n.has(r))return;return n.add(r),"later report, on an output that the session's own commands can also write to: "+E(r)},wordsAtEnd(){if(e===void 0)return"Claude Code ended without saying whether it set up the built-in gh. Claude Code's debug log for the session may say more (claude-code-debug.txt; the operator guide says where it lies and how long it is kept)";return e==="still_trying"&&n.size===0?"not set up: Claude Code ended while it was still trying to set it up. Claude Code's debug log for the session may say more (claude-code-debug.txt; the operator guide says where it lies and how long it is kept)":void 0}}}function LGl(e,n=!1){return(!n?`if [ -n "\${GH_TOKEN:-}\${GITHUB_TOKEN:-}\${GH_ENTERPRISE_TOKEN:-}\${GITHUB_ENTERPRISE_TOKEN:-}" ]; then
  exec '${e}' "$@"
fi
`:`case "\${GH_TOKEN:-}" in ''|'${Wae}') ;; *) exec '${e}' "$@" ;; esac
case "\${GITHUB_TOKEN:-}" in ''|'${Wae}') ;; *) exec '${e}' "$@" ;; esac
if [ -n "\${GH_ENTERPRISE_TOKEN:-}\${GITHUB_ENTERPRISE_TOKEN:-}" ]; then
  exec '${e}' "$@"
fi
`)+`host="\${GH_HOST:-}"
repo="\${GH_REPO:-}"
prev=''
for a in "$@"; do
  if [ "$prev" = '--hostname' ]; then host="$a"; prev=''; continue; fi
  if [ "$prev" = '--repo' ]; then repo="$a"; prev=''; continue; fi
  case "$a" in
    --hostname) prev='--hostname' ;;
    --hostname=*) host="\${a#--hostname=}" ;;
    -R|--repo) prev='--repo' ;;
    --repo=*) repo="\${a#--repo=}" ;;
    -R=*) repo="\${a#-R=}" ;;
    -R?*) repo="\${a#-R}" ;;
  esac
done
`+`# Hostnames are case-insensitive \u2014 normalize before every compare.
`+`host="$(printf %s "$host" | tr '[:upper:]' '[:lower:]')"
if [ -n "$host" ] && [ "$host" != '${Er}' ]; then
  exec '${e}' "$@"
fi
# A -R/--repo/GH_REPO [HOST/]OWNER/REPO (or URL) carries its own host
# and overrides the checkout. Otherwise repo-scoped commands resolve
`+`# their target from the checkout remote, not GH_HOST \u2014 treat a
`+`# non-github.com origin as a GHE signal. An EXPLICIT github.com host
# above skips the origin probe: it must not be kicked off the relay
# by the checkout heuristic.
rhost=''
if [ -n "$repo" ]; then
  case "$repo" in
    *://*) rhost="\${repo#*://}"; rhost="\${rhost%%/*}"; rhost="\${rhost##*@}"; rhost="\${rhost%%:*}" ;;
    */*/*) rhost="\${repo%%/*}" ;;
  esac
elif [ -z "$host" ]; then
  origin="$(git config --get remote.origin.url 2>/dev/null || true)"
  case "$origin" in
    *://*) rhost="\${origin#*://}"; rhost="\${rhost%%/*}"; rhost="\${rhost##*@}"; rhost="\${rhost%%:*}" ;;
    *@*:*) rhost="\${origin#*@}"; rhost="\${rhost%%:*}" ;;
  esac
fi
rhost="$(printf %s "$rhost" | tr '[:upper:]' '[:lower:]')"
if [ -n "$rhost" ] && [ "$rhost" != '${Er}' ]; then
  exec '${e}' "$@"
fi
`}import{constants as w}from"fs";import{open as G,unlink as m}from"fs/promises";var y=["/etc/ssl/certs/ca-certificates.crt","/etc/pki/tls/certs/ca-bundle.crt"],N=1048576,C=8388608;async function yWs(e,n,a=y){if(e===void 0)return{status:"unavailable",reason:"variable_unset"};let r=await SWs(e,N);if(r.kind!=="text")return{status:"unavailable",reason:r.kind==="too_large"?"file_too_large":"file_unreadable"};if(/^-----BEGIN (?!CERTIFICATE-----)[A-Z0-9 ]*CERTIFICATE-----/m.test(r.text))return{status:"unavailable",reason:"file_other_certificate_kinds"};let u=r.text.match(zN);if(!u)return{status:"unavailable",reason:"file_not_pem"};let o=new Set,s,f=[];for(let i of a){let _=await SWs(i,C);if(_.kind!=="text")continue;let g=R2e(_.text,"git trust bundle",void 0,o);if(g?.match(zN)){s=g,f=_.text.match(zN)??[];break}}if(s===void 0)return{status:"unavailable",reason:"no_system_roots"};let O=R2e(r.text,"git trust bundle",void 0,o)?.match(zN)??[],h=new Set(s.match(zN)),c=s.endsWith(`
`)?s:`${s}
`;for(let i of O)if(!h.has(i))h.add(i),c+=`${i}
`;try{await po(n,c,384)}catch(i){return t(`[runner:session] governed git: the trust bundle could not be written: ${d(i)}`,{level:"warn"}),await m(n).catch(()=>{}),{status:"unavailable",reason:"bundle_write_failed"}}let T=new Set([...h].map(i0t)),p=new Set([...f,...u].map(i0t).filter((i)=>!T.has(i))).size,b=new Set(CSt(c)),l=new Set([...o].filter((i)=>b.has(i)).map(i0t)).size;if(l>0)t(`[runner:session] governed git: kept ${l} certificate block(s) in the trust bundle without checking their keys against the deny list, because this runtime could not parse them or read their keys`);return{status:"built",path:n,...p>0&&{certificatesLeftOut:p},...l>0&&{certificatesUnjudged:l}}}async function LXi(e){try{await m(e)}catch(n){if(!Y(n))throw n}}async function SWs(e,n){let a;try{a=await G(e,w.O_RDONLY|SIe)}catch{return{kind:"unreadable"}}try{let r=await a.stat();if(!r.isFile())return{kind:"unreadable"};if(r.size>n)return{kind:"too_large"};let u=Buffer.alloc(n+1),o=0;while(o<u.length){let{bytesRead:s}=await a.read(u,o,u.length-o,o);if(s===0)break;o+=s}if(o>n)return{kind:"too_large"};return{kind:"text",text:u.toString("utf8",0,o)}}catch{return{kind:"unreadable"}}finally{await a.close().catch(()=>{})}}
export{DXi,MGl,DGl,LGl,yWs,LXi,SWs};
