// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{YPs,N}from"./chunk-fq96j556.js";function jo(){return YPs.of(N().host)}function sz(){return jo().mergedSettings}function Qo(t){jo().invalidateAll(t)}function hNt(){let t=jo();if(t.isLoadingFromDisk)t.isLoadingFromDisk=!1,t.invalidateAll()}function ZOo(){return jo().pluginBase}function Obl(t){jo().setPluginBase(t)}function PUi(){return jo().userBase.attribution}function akr(){return jo().userBase.modelSettings}function Ibl(){return jo().pluginAgentSettingProvider}function Pbl(t){jo().pluginAgentSettingProvider=t}function COs(){return jo().subagentStatusLinePluginContext}function Lbl(t){jo().subagentStatusLinePluginContext=t}function Mbl(){jo().clearPluginBase()}
export{jo,sz,Qo,hNt,ZOo,Obl,PUi,akr,Ibl,Pbl,COs,Lbl,Mbl};
