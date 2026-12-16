import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"
import {
  type KeychainBinding,
  type KeychainRoleName,
  resolveKeychainBindingsFromTexts,
} from "../adapters/macos-keychain"

const cache = new Map<string, Record<KeychainRoleName, KeychainBinding>>()

// Only the private rendered fixture is instrumented. Alias exports retain the
// native function body, lexical dependencies, and normal graph initialization.
export function writeGraphCredentialHarness(options: {
  root: string
  version: string
  renderDir: string
  outDir: string
}): string {
  const graph = realpathSync(join(options.renderDir, "graph.patched", "darwin-arm64"))
  const staging = realpathSync(join(options.root, "staging"))
  if (!relative(staging, graph).startsWith("..")) throw new Error("Refusing to instrument staged graph")
  let bindings = cache.get(graph)
  if (!bindings) {
    const files = readdirSync(graph).filter((file) => file.endsWith(".js") && file !== "cli.js")
    const texts = new Map(files.map((file) => [file, readFileSync(join(graph, file), "utf8")]))
    bindings = resolveKeychainBindingsFromTexts(texts, options.root, options.version)
    for (const [role, binding] of Object.entries(bindings)) {
      if (role === "enableConfigs" || role === "initSinks") continue
      const path = join(graph, binding.file)
      writeFileSync(path, `${readFileSync(path, "utf8")}\nexport {${binding.name} as __pcc_${role}};\n`)
    }
    cache.set(graph, bindings)
  }
  const importBinding = ([role, binding]: [string, KeychainBinding]) => {
    const exported = role === "enableConfigs" || role === "initSinks" ? role : `__pcc_${role}`
    return `const {${exported}:${role}}=await import(${JSON.stringify(join(graph, binding.file))});`
  }
  const prefetchImports = Object.entries(bindings)
    .filter(([role]) => role.startsWith("prefetch"))
    .map(importBinding)
    .join("\n")
  const imports = Object.entries(bindings)
    .filter(([role]) => !role.startsWith("prefetch"))
    .map(importBinding)
    .join("\n")
  const source = `
const action=process.env.CLAUDE_KEYCHAIN_HARNESS_ACTION;
const finish=(value)=>{process.stdout.write(JSON.stringify(value)+"\\n");process.exit(0)};
try {
  const calls=[];
  if(action==="prefetch") {
    const {mock}=await import("bun:test");
    const native=await import("node:child_process");
    mock.module("node:child_process",()=>({...native,execFile:(file,args,options,callback)=>{
      if(file!=="security"||args[0]!=="find-generic-password")throw Error("Unexpected subprocess in native prefetch observer");
      calls.push({file,args});
      const cb=typeof options==="function"?options:callback;
      queueMicrotask(()=>cb(Object.assign(new Error("synthetic missing credential"),{code:44}),"",""));
      return {kill(){}};
    }}));
    ${prefetchImports}
    prefetch();await prefetchDone();finish({calls});
  }
  ${imports}
  await enableConfigs();
  initSinks();
  if(process.env.CLAUDE_KEYCHAIN_REMOVE_BEFORE_ACTION==="1"){
    const path=process.env.CLAUDE_CODE_KEYCHAIN_PATH;
    if(!path||!path.startsWith(process.cwd()+"/"))throw Error("Keychain removal requires a fixture-local path");
    const removed=Bun.spawnSync(["/usr/bin/security","delete-keychain",path]);
    if(removed.exitCode!==0)throw Error("Unable to remove fixture Keychain");
    console.error("Keychain fixture removed before native action");
  }
  const env=process.env;
  const read=()=>accessor().readAsyncStrict?.()??accessor().readAsync();
  if(action==="oauth-write-refresh"){
    const token={accessToken:env.CLAUDE_KEYCHAIN_ACCESS_A,refreshToken:env.CLAUDE_KEYCHAIN_REFRESH_A,expiresAt:Date.now()+36e5,scopes:["user:inference","user:profile"],subscriptionType:"pro",rateLimitTier:null};
    const first=await oauthSaver(token),second=await oauthSaver({...token,accessToken:env.CLAUDE_KEYCHAIN_ACCESS_B,refreshToken:env.CLAUDE_KEYCHAIN_REFRESH_B});
    const stored=await read();finish({first:first.success,second:second.success,stored:stored?.claudeAiOauth?.accessToken===env.CLAUDE_KEYCHAIN_ACCESS_B});
  }
  if(action==="oauth-read"){const value=await read();finish({empty:Object.keys(value??{}).length===0,selected:value?.claudeAiOauth?.accessToken===env.CLAUDE_KEYCHAIN_SELECTED_ACCESS,plaintext:value?.claudeAiOauth?.accessToken===env.CLAUDE_KEYCHAIN_PLAINTEXT_ACCESS})}
  if(action==="secure-delete"){const deleted=await accessor().delete();finish({deleted,empty:Object.keys(await read()??{}).length===0})}
  if(action==="mutate"){
    const field=env.CLAUDE_KEYCHAIN_MUTATION_FIELD,value=env.CLAUDE_KEYCHAIN_MUTATION_VALUE;
    if(!field||!value)throw Error("missing mutation input");
    const result=await accessor().mutate((previous)=>{const until=Date.now()+250;while(Date.now()<until){}return {...previous,[field]:value}});finish({success:result.success});
  }
  if(action==="legacy-write"){await legacyWrite(env.CLAUDE_KEYCHAIN_LEGACY_KEY);finish({stored:legacyReadSync()?.key===env.CLAUDE_KEYCHAIN_LEGACY_KEY})}
  if(action==="legacy-delete"){await legacyDelete();finish({deleted:legacyReadSync()===null})}
  if(action==="legacy-delete-outer"){await legacyDeleteOuter();finish({deleted:true})}
  if(action==="legacy-read"){finish({sync:legacyReadSync()?.key===env.CLAUDE_KEYCHAIN_LEGACY_KEY,async:(await legacyReadAsync())?.key===env.CLAUDE_KEYCHAIN_LEGACY_KEY})}
  if(action==="legacy-guard"){finish({sync:legacyReadSyncPublic()===null,async:await legacyReadAsyncPublic()===null})}
  if(action==="session-resume"){
    const resumed=await resume({load:async()=>[{}]},crypto.randomUUID(),process.cwd(),process.env);
    const dir=typeof resumed==="string"?resumed:resumed?.configDir;
    const root=typeof resumed==="string"?resumed:resumed?.root??dir;
    if(!dir)throw Error("SessionStore resume did not materialize");
    let result;try{const value=await Bun.file(dir+"/.credentials.json").json();result={selected:value?.claudeAiOauth?.accessToken===env.CLAUDE_KEYCHAIN_SELECTED_ACCESS,plaintext:value?.claudeAiOauth?.accessToken===env.CLAUDE_KEYCHAIN_PLAINTEXT_ACCESS,refreshStripped:value?.claudeAiOauth?.refreshToken===undefined}}finally{await cleanup(root)}finish(result);
  }
  if(action==="doctor-probe")finish({healthy:await doctor()===null});
  if(action==="plugin-eval"){
    const value=await pluginEval(undefined,60);
    finish({selected:value?.kind==="oauth"&&value.accessToken===env.CLAUDE_KEYCHAIN_SELECTED_ACCESS,plaintext:value?.accessToken===env.CLAUDE_KEYCHAIN_PLAINTEXT_ACCESS});
  }
  throw Error("unknown harness action");
}catch(error){console.error(error?.message??String(error));console.error(error?.stack??String(error));process.exit(1)}
`
  mkdirSync(options.outDir, { recursive: true })
  const path = join(options.outDir, "cli.keychain-harness.js")
  writeFileSync(path, source)
  return path
}
