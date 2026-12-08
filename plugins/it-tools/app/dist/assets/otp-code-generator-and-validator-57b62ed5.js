import{u as le,I as ce}from"./useQRCode-72ad1ea8.js";import{o,c as k,bA as Q,bx as Z,by as ee,bz as te,d as W,a as w,cK as de,e as p,f as a,R as y,S as P,Q as $,F as T,b4 as re,aG as O,D as j,E as x,H as I,I as oe,K as ue,cL as pe,M as F,N as ge,aV as L,b as fe,s as U,i as C,w as R,cM as E,l as G,t as H,g as m,a8 as he,m as ie,b9 as ne,cN as me,a6 as ye,ag as ve,x as xe,v as be,y as _e,B as Ce}from"./index-2790f63b.js";import{c as M}from"./index-9c6acb97.js";import{c as $e}from"./token-generator.service-88f1041e.js";import{_ as q}from"./InputCopyable.vue_vue_type_script_setup_true_lang-080931e8.js";import{c as Se}from"./computedRefreshable-cb575c14.js";import"./is-browser-fc34c9a6.js";import"./use-locale-f18e0dde.js";import"./browser-9d43139f.js";import"./_commonjs-dynamic-modules-302442b1.js";import"./___vite-browser-external_commonjs-proxy-1cc2a5e6.js";const ke=["id"],we=["stop-color"],Pe=["stop-color"],Be=["viewBox"],ze=["d","stroke-width"],Re=["d","stroke-width"],Ne={success:(o(),k(Q)),error:(o(),k(Z)),warning:(o(),k(ee)),info:(o(),k(te))};var Ie=W({name:"ProgressCircle",props:{clsPrefix:{type:String,required:!0},status:{type:String,required:!0},strokeWidth:{type:Number,required:!0},fillColor:[String,Object],railColor:String,railStyle:[String,Object],percentage:{type:Number,default:0},offsetDegree:{type:Number,default:0},showIndicator:{type:Boolean,required:!0},indicatorTextColor:String,unit:String,viewBoxWidth:{type:Number,required:!0},gapDegree:{type:Number,required:!0},gapOffsetDegree:{type:Number,default:0}},setup(e,{slots:r}){const d=w(()=>{const t="gradient",{fillColor:n}=e;return typeof n=="object"?`${t}-${de(JSON.stringify(n))}`:t});function u(t,n,g,c){const{gapDegree:b,viewBoxWidth:h,strokeWidth:v}=e,s=50,_=0,f=s,l=0,N=100,B=50+v/2,S=`M ${B},${B} m ${_},${f}
      a ${s},${s} 0 1 1 ${l},-100
      a ${s},${s} 0 1 1 0,${N}`,z=Math.PI*2*s;return{pathString:S,pathStyle:{stroke:c==="rail"?g:typeof e.fillColor=="object"?`url(#${d.value})`:g,strokeDasharray:`${Math.min(t,100)/100*(z-b)}px ${h*8}px`,strokeDashoffset:`-${b/2}px`,transformOrigin:n?"center":void 0,transform:n?`rotate(${n}deg)`:void 0}}}const i=()=>{const t=typeof e.fillColor=="object",n=t?e.fillColor.stops[0]:"",g=t?e.fillColor.stops[1]:"";return t&&(o(),p("defs",null,[a("linearGradient",{id:d.value,x1:"0%",y1:"100%",x2:"100%",y2:"0%"},[a("stop",{offset:"0%","stop-color":n},null,8,we),a("stop",{offset:"100%","stop-color":g},null,8,Pe)],8,ke)]))};return()=>{const{fillColor:t,railColor:n,strokeWidth:g,offsetDegree:c,status:b,percentage:h,showIndicator:v,indicatorTextColor:s,unit:_,gapOffsetDegree:f,clsPrefix:l}=e,{pathString:N,pathStyle:B}=u(100,0,n,"rail"),{pathString:S,pathStyle:z}=u(h,c,t,"fill"),D=100+g;return o(),p("div",{class:y(`${l}-progress-content`),role:"none"},[a("div",{class:y(`${l}-progress-graph`),"aria-hidden":!0},[a("div",{class:y(`${l}-progress-graph-circle`),style:P({transform:f?`rotate(${f}deg)`:void 0})},[(o(),p("svg",{viewBox:`0 0 ${D} ${D}`},[$(()=>i()),a("g",null,[a("path",{class:y(`${l}-progress-graph-circle-rail`),d:N,"stroke-width":g,"stroke-linecap":"round",fill:"none",style:P(B)},null,14,ze)]),a("g",null,[a("path",{class:y([`${l}-progress-graph-circle-fill`,h===0&&`${l}-progress-graph-circle-fill--empty`]),d:S,"stroke-width":g,"stroke-linecap":"round",fill:"none",style:P(z)},null,14,Re)])],8,Be))],6)],2),v?(o(),p("div",{key:0},[r.default?(o(),p("div",{key:0,class:y(`${l}-progress-custom-content`),role:"none"},[$(()=>r.default())],2)):(o(),p(T,{key:1},[b!=="default"?(o(),p("div",{key:0,class:y(`${l}-progress-icon`),"aria-hidden":!0},[(o(),k(re,{clsPrefix:l},{default:()=>Ne[b]},1032,["clsPrefix"]))],2)):(o(),p("div",{key:1,class:y(`${l}-progress-text`),style:P({color:s}),role:"none"},[a("span",{class:y(`${l}-progress-text__percentage`)},[$(()=>h)],2),a("span",{class:y(`${l}-progress-text__unit`)},[$(()=>_)],2)],6))],64))])):$(()=>null)],2)}}});const Te={success:(o(),k(Q)),error:(o(),k(Z)),warning:(o(),k(ee)),info:(o(),k(te))};var De=W({name:"ProgressLine",props:{clsPrefix:{type:String,required:!0},percentage:{type:Number,default:0},railColor:String,railStyle:[String,Object],fillColor:[String,Object],status:{type:String,required:!0},indicatorPlacement:{type:String,required:!0},indicatorTextColor:String,unit:{type:String,default:"%"},processing:{type:Boolean,required:!0},showIndicator:{type:Boolean,required:!0},height:[String,Number],railBorderRadius:[String,Number],fillBorderRadius:[String,Number]},setup(e,{slots:r}){const d=w(()=>O(e.height)),u=w(()=>typeof e.fillColor=="object"?`linear-gradient(to right, ${e.fillColor?.stops[0]} , ${e.fillColor?.stops[1]})`:e.fillColor),i=w(()=>e.railBorderRadius!==void 0?O(e.railBorderRadius):e.height!==void 0?O(e.height,{c:.5}):""),t=w(()=>e.fillBorderRadius!==void 0?O(e.fillBorderRadius):e.railBorderRadius!==void 0?O(e.railBorderRadius):e.height!==void 0?O(e.height,{c:.5}):"");return()=>{const{indicatorPlacement:n,railColor:g,railStyle:c,percentage:b,unit:h,indicatorTextColor:v,status:s,showIndicator:_,processing:f,clsPrefix:l}=e;return o(),p("div",{class:y(`${l}-progress-content`),role:"none"},[a("div",{class:y(`${l}-progress-graph`),"aria-hidden":!0},[a("div",{class:y([`${l}-progress-graph-line`,{[`${l}-progress-graph-line--indicator-${n}`]:!0}])},[a("div",{class:y(`${l}-progress-graph-line-rail`),style:P([{backgroundColor:g,height:d.value,borderRadius:i.value},c])},[a("div",{class:y([`${l}-progress-graph-line-fill`,f&&`${l}-progress-graph-line-fill--processing`]),style:P({maxWidth:`${e.percentage}%`,background:u.value,height:d.value,lineHeight:d.value,borderRadius:t.value})},[n==="inside"?(o(),p("div",{key:0,class:y(`${l}-progress-graph-line-indicator`),style:P({color:v})},[r.default?(o(),p(T,{key:0},[$(()=>r.default())],64)):(o(),p(T,{key:1},[$(()=>`${b}${h}`)],64))],6)):$(()=>null)],6)],6)],2)],2),_&&n==="outside"?(o(),p("div",{key:0},[r.default?(o(),p("div",{key:0,class:y(`${l}-progress-custom-content`),style:P({color:v}),role:"none"},[$(()=>r.default())],6)):(o(),p(T,{key:1},[s==="default"?(o(),p("div",{key:0,role:"none",class:y(`${l}-progress-icon ${l}-progress-icon--as-text`),style:P({color:v})},[$(()=>b),$(()=>h)],6)):(o(),p("div",{key:1,class:y(`${l}-progress-icon`),"aria-hidden":!0},[(o(),k(re,{clsPrefix:l},{default:()=>Te[s]},1032,["clsPrefix"]))],2))],64))])):$(()=>null)],2)}}});const Oe=["id"],We=["stop-color"],Ae=["stop-color"],je=["d","stroke-width"],Me=["d","stroke-width"],qe=["viewBox"];function J(e,r,d=100){return`m ${d/2} ${d/2-e} a ${e} ${e} 0 1 1 0 ${2*e} a ${e} ${e} 0 1 1 0 -${2*e}`}var Ge=W({name:"ProgressMultipleCircle",props:{clsPrefix:{type:String,required:!0},viewBoxWidth:{type:Number,required:!0},percentage:{type:Array,default:[0]},strokeWidth:{type:Number,required:!0},circleGap:{type:Number,required:!0},showIndicator:{type:Boolean,required:!0},fillColor:{type:Array,default:()=>[]},railColor:{type:Array,default:()=>[]},railStyle:{type:Array,default:()=>[]}},setup(e,{slots:r}){const d=w(()=>e.percentage.map((i,t)=>`${Math.PI*i/100*(e.viewBoxWidth/2-e.strokeWidth/2*(1+2*t)-e.circleGap*t)*2}, ${e.viewBoxWidth*8}`)),u=(i,t)=>{const n=e.fillColor[t],g=typeof n=="object"?n.stops[0]:"",c=typeof n=="object"?n.stops[1]:"";return typeof e.fillColor[t]=="object"&&(o(),p("linearGradient",{id:`gradient-${t}`,x1:"100%",y1:"0%",x2:"0%",y2:"100%"},[a("stop",{offset:"0%","stop-color":g},null,8,We),a("stop",{offset:"100%","stop-color":c},null,8,Ae)],8,Oe))};return()=>{const{viewBoxWidth:i,strokeWidth:t,circleGap:n,showIndicator:g,fillColor:c,railColor:b,railStyle:h,percentage:v,clsPrefix:s}=e;return o(),p("div",{class:y(`${s}-progress-content`),role:"none"},[a("div",{class:y(`${s}-progress-graph`),"aria-hidden":!0},[a("div",{class:y(`${s}-progress-graph-circle`)},[(o(),p("svg",{viewBox:`0 0 ${i} ${i}`},[a("defs",null,[$(()=>v.map((_,f)=>u(_,f)))]),$(()=>v.map((_,f)=>(o(),p("g",{key:f},[a("path",{class:y(`${s}-progress-graph-circle-rail`),d:J(i/2-t/2*(1+2*f)-n*f,t,i),"stroke-width":t,"stroke-linecap":"round",fill:"none",style:P([{strokeDashoffset:0,stroke:b[f]},h[f]])},null,14,je),a("path",{class:y([`${s}-progress-graph-circle-fill`,_===0&&`${s}-progress-graph-circle-fill--empty`]),d:J(i/2-t/2*(1+2*f)-n*f,t,i),"stroke-width":t,"stroke-linecap":"round",fill:"none",style:P({strokeDasharray:d.value[f],strokeDashoffset:0,stroke:typeof c[f]=="object"?`url(#gradient-${f})`:c[f]})},null,14,Me)]))))],8,qe))],2)],2),g&&r.default?(o(),p("div",{key:0},[a("div",{class:y(`${s}-progress-text`)},[$(()=>r.default())],2)])):$(()=>null)],2)}}}),He=j([x("progress",{display:"inline-block"},[x("progress-icon",`
 color: var(--n-icon-color);
 transition: color .3s var(--n-bezier);
 `),I("line",`
 width: 100%;
 display: block;
 `,[x("progress-content",`
 display: flex;
 align-items: center;
 `,[x("progress-graph",{flex:1})]),x("progress-custom-content",{marginLeft:"14px"}),x("progress-icon",`
 width: 30px;
 padding-left: 14px;
 height: var(--n-icon-size-line);
 line-height: var(--n-icon-size-line);
 font-size: var(--n-icon-size-line);
 `,[I("as-text",`
 color: var(--n-text-color-line-outer);
 text-align: center;
 width: 40px;
 font-size: var(--n-font-size);
 padding-left: 4px;
 transition: color .3s var(--n-bezier);
 `)])]),I("circle, dashboard",{width:"120px"},[x("progress-custom-content",`
 position: absolute;
 left: 50%;
 top: 50%;
 transform: translateX(-50%) translateY(-50%);
 display: flex;
 align-items: center;
 justify-content: center;
 `),x("progress-text",`
 position: absolute;
 left: 50%;
 top: 50%;
 transform: translateX(-50%) translateY(-50%);
 display: flex;
 align-items: center;
 color: inherit;
 font-size: var(--n-font-size-circle);
 color: var(--n-text-color-circle);
 font-weight: var(--n-font-weight-circle);
 transition: color .3s var(--n-bezier);
 white-space: nowrap;
 `),x("progress-icon",`
 position: absolute;
 left: 50%;
 top: 50%;
 transform: translateX(-50%) translateY(-50%);
 display: flex;
 align-items: center;
 color: var(--n-icon-color);
 font-size: var(--n-icon-size-circle);
 `)]),I("multiple-circle",`
 width: 200px;
 color: inherit;
 `,[x("progress-text",`
 font-weight: var(--n-font-weight-circle);
 color: var(--n-text-color-circle);
 position: absolute;
 left: 50%;
 top: 50%;
 transform: translateX(-50%) translateY(-50%);
 display: flex;
 align-items: center;
 justify-content: center;
 transition: color .3s var(--n-bezier);
 `)]),x("progress-content",{position:"relative"}),x("progress-graph",{position:"relative"},[x("progress-graph-circle",[j("svg",{verticalAlign:"bottom"}),x("progress-graph-circle-fill",`
 stroke: var(--n-fill-color);
 transition:
 opacity .3s var(--n-bezier),
 stroke .3s var(--n-bezier),
 stroke-dasharray .3s var(--n-bezier);
 `,[I("empty",{opacity:0})]),x("progress-graph-circle-rail",`
 transition: stroke .3s var(--n-bezier);
 overflow: hidden;
 stroke: var(--n-rail-color);
 `)]),x("progress-graph-line",[I("indicator-inside",[x("progress-graph-line-rail",`
 height: 16px;
 line-height: 16px;
 border-radius: 10px;
 `,[x("progress-graph-line-fill",`
 height: inherit;
 border-radius: 10px;
 `),x("progress-graph-line-indicator",`
 background: #0000;
 white-space: nowrap;
 text-align: right;
 margin-left: 14px;
 margin-right: 14px;
 height: inherit;
 font-size: 12px;
 color: var(--n-text-color-line-inner);
 transition: color .3s var(--n-bezier);
 `)])]),I("indicator-inside-label",`
 height: 16px;
 display: flex;
 align-items: center;
 `,[x("progress-graph-line-rail",`
 flex: 1;
 transition: background-color .3s var(--n-bezier);
 `),x("progress-graph-line-indicator",`
 background: var(--n-fill-color);
 font-size: 12px;
 transform: translateZ(0);
 display: flex;
 vertical-align: middle;
 height: 16px;
 line-height: 16px;
 padding: 0 10px;
 border-radius: 10px;
 position: absolute;
 white-space: nowrap;
 color: var(--n-text-color-line-inner);
 transition:
 right .2s var(--n-bezier),
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 `)]),x("progress-graph-line-rail",`
 position: relative;
 overflow: hidden;
 height: var(--n-rail-height);
 border-radius: 5px;
 background-color: var(--n-rail-color);
 transition: background-color .3s var(--n-bezier);
 `,[x("progress-graph-line-fill",`
 background: var(--n-fill-color);
 position: relative;
 border-radius: 5px;
 height: inherit;
 width: 100%;
 max-width: 0%;
 transition:
 background-color .3s var(--n-bezier),
 max-width .2s var(--n-bezier);
 `,[I("processing",[j("&::after",`
 content: "";
 background-image: var(--n-line-bg-processing);
 animation: progress-processing-animation 2s var(--n-bezier) infinite;
 `)])])])])])]),j("@keyframes progress-processing-animation",`
 0% {
 position: absolute;
 left: 0;
 top: 0;
 bottom: 0;
 right: 100%;
 opacity: 1;
 }
 66% {
 position: absolute;
 left: 0;
 top: 0;
 bottom: 0;
 right: 0;
 opacity: 0;
 }
 100% {
 position: absolute;
 left: 0;
 top: 0;
 bottom: 0;
 right: 0;
 opacity: 0;
 }
 `)]);const Ve=["aria-valuenow","role"],Le={...oe.props,processing:Boolean,type:{type:String,default:"line"},gapDegree:Number,gapOffsetDegree:Number,status:{type:String,default:"default"},railColor:[String,Array],railStyle:[String,Array],color:[String,Array,Object],viewBoxWidth:{type:Number,default:100},strokeWidth:{type:Number,default:7},percentage:[Number,Array],unit:{type:String,default:"%"},showIndicator:{type:Boolean,default:!0},indicatorPosition:{type:String,default:"outside"},indicatorPlacement:{type:String,default:"outside"},indicatorTextColor:String,circleGap:{type:Number,default:1},height:Number,borderRadius:[String,Number],fillBorderRadius:[String,Number],offsetDegree:Number};var Ue=W({name:"Progress",props:Le,setup(e){const r=w(()=>e.indicatorPlacement||e.indicatorPosition),d=w(()=>{if(e.gapDegree||e.gapDegree===0)return e.gapDegree;if(e.type==="dashboard")return 75}),{mergedClsPrefixRef:u,inlineThemeDisabled:i}=ue(e),t=oe("Progress","-progress",He,pe,e,u),n=w(()=>{const{status:c}=e,{common:{cubicBezierEaseInOut:b},self:{fontSize:h,fontSizeCircle:v,railColor:s,railHeight:_,iconSizeCircle:f,iconSizeLine:l,textColorCircle:N,textColorLineInner:B,textColorLineOuter:S,lineBgProcessing:z,fontWeightCircle:D,[F("iconColor",c)]:V,[F("fillColor",c)]:A}}=t.value;return{"--n-bezier":b,"--n-fill-color":A,"--n-font-size":h,"--n-font-size-circle":v,"--n-font-weight-circle":D,"--n-icon-color":V,"--n-icon-size-circle":f,"--n-icon-size-line":l,"--n-line-bg-processing":z,"--n-rail-color":s,"--n-rail-height":_,"--n-text-color-circle":N,"--n-text-color-line-inner":B,"--n-text-color-line-outer":S}}),g=i?ge("progress",w(()=>e.status[0]),n,e):void 0;return{mergedClsPrefix:u,mergedIndicatorPlacement:r,gapDeg:d,cssVars:i?void 0:n,themeClass:g?.themeClass,onRender:g?.onRender}},render(){const{type:e,cssVars:r,indicatorTextColor:d,showIndicator:u,status:i,railColor:t,railStyle:n,color:g,percentage:c,viewBoxWidth:b,strokeWidth:h,mergedIndicatorPlacement:v,unit:s,borderRadius:_,fillBorderRadius:f,height:l,processing:N,circleGap:B,mergedClsPrefix:S,gapDeg:z,gapOffsetDegree:D,themeClass:V,$slots:A,onRender:ae}=this;return ae?.(),o(),p("div",{class:y([V,`${S}-progress`,`${S}-progress--${e}`,`${S}-progress--${i}`]),style:P(r),"aria-valuemax":100,"aria-valuemin":0,"aria-valuenow":c,role:e==="circle"||e==="line"||e==="dashboard"?"progressbar":"none"},[e==="circle"||e==="dashboard"?(o(),k(Ie,{key:0,clsPrefix:S,status:i,showIndicator:u,indicatorTextColor:d,railColor:t,fillColor:g,railStyle:n,offsetDegree:this.offsetDegree,percentage:c,viewBoxWidth:b,strokeWidth:h,gapDegree:z===void 0?e==="dashboard"?75:0:z,gapOffsetDegree:D,unit:s},L(A),1032,["clsPrefix","status","showIndicator","indicatorTextColor","railColor","fillColor","railStyle","offsetDegree","percentage","viewBoxWidth","strokeWidth","gapDegree","gapOffsetDegree","unit"])):(o(),p(T,{key:1},[e==="line"?(o(),k(De,{key:0,clsPrefix:S,status:i,showIndicator:u,indicatorTextColor:d,railColor:t,fillColor:g,railStyle:n,percentage:c,processing:N,indicatorPlacement:v,unit:s,fillBorderRadius:f,railBorderRadius:_,height:l},L(A),1032,["clsPrefix","status","showIndicator","indicatorTextColor","railColor","fillColor","railStyle","percentage","processing","indicatorPlacement","unit","fillBorderRadius","railBorderRadius","height"])):(o(),p(T,{key:1},[e==="multiple-circle"?(o(),k(Ge,{key:0,clsPrefix:S,strokeWidth:h,railColor:t,fillColor:g,railStyle:n,viewBoxWidth:b,percentage:c,showIndicator:u,circleGap:B},L(A),1032,["clsPrefix","strokeWidth","railColor","fillColor","railStyle","viewBoxWidth","percentage","showIndicator","circleGap"])):$(()=>null)],64))],64))],14,Ve)}});const Ee={viewBox:"0 0 24 24",width:"1.2em",height:"1.2em"};function Xe(e,r){return o(),p("svg",Ee,[...r[0]||(r[0]=[a("path",{fill:"currentColor",d:"M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 0 0-8 8a8 8 0 0 0 8 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18a6 6 0 0 1-6-6a6 6 0 0 1 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z"},null,-1)])])}const Ye={name:"mdi-refresh",render:Xe};function Fe(e){return(e.match(/.{1,2}/g)??[]).map(r=>Number.parseInt(r,16))}function Je(e,r){return M.HmacSHA1(M.enc.Hex.parse(e),M.enc.Hex.parse(se(r))).toString(M.enc.Hex)}function se(e){const r="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";return(e.toUpperCase().replace(/=+$/,"").split("").map(i=>r.indexOf(i).toString(2).padStart(5,"0")).join("").match(/.{1,8}/g)??[]).map(i=>Number.parseInt(i,2).toString(16).padStart(2,"0")).join("")}function Ke({key:e,counter:r=0}){const d=Je(r.toString(16).padStart(16,"0"),e),u=Fe(d),i=u[19]&15,t=(u[i]&127)<<24|(u[i+1]&255)<<16|(u[i+2]&255)<<8|u[i+3]&255;return String(t%1e6).padStart(6,"0")}function Y({now:e,timeStep:r}){return Math.floor(e/1e3/r)}function X({key:e,now:r=Date.now(),timeStep:d=30}){const u=Y({now:r,timeStep:d});return Ke({key:e,counter:u})}function Qe({secret:e,app:r="IT-Tools",account:d="demo-user",algorithm:u="SHA1",digits:i=6,period:t=30}){const g=fe({issuer:r,secret:e,algorithm:u,digits:i,period:t}).map((c,b)=>`${encodeURIComponent(b)}=${encodeURIComponent(c)}`).join("&");return`otpauth://totp/${encodeURIComponent(r)}:${encodeURIComponent(d)}?${g}`}function K(){return $e({length:16,alphabet:"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"})}const Ze={flex:"","items-center":""},et=W({__name:"token-display",props:{tokens:{}},setup(e){const r=e,{copy:d,isJustCopied:u}=U({createToast:!1}),{copy:i,isJustCopied:t}=U({createToast:!1}),{copy:n,isJustCopied:g}=U({createToast:!1}),{tokens:c}=he(r);return(b,h)=>{const v=ie,s=ne;return o(),p("div",null,[h[3]||(h[3]=a("div",{"mb-5px":"","w-full":"",flex:"","items-center":""},[a("div",{"flex-1":"","text-left":""}," Previous "),a("div",{"flex-1":"","text-center":""}," Current OTP "),a("div",{"flex-1":"","text-right":""}," Next ")],-1)),a("div",Ze,[C(s,{tooltip:m(u)?"Copied !":"Copy previous OTP",position:"bottom","flex-1":""},{default:R(()=>[C(v,{"data-test-id":"previous-otp","w-full":"","important:h-12":"","important:rounded-r-none":"","important:font-mono":"",onClick:h[0]||(h[0]=E(_=>m(d)(m(c).previous),["prevent"]))},{default:R(()=>[G(H(m(c).previous),1)]),_:1})]),_:1},8,["tooltip"]),C(s,{tooltip:m(t)?"Copied !":"Copy current OTP",position:"bottom","flex-1":"","flex-basis-5xl":""},{default:R(()=>[C(v,{"data-test-id":"current-otp","w-full":"","important:border-x":"1px solid gray op-40","important:h-12":"","important:rounded-0":"","important:text-22px":"",onClick:h[1]||(h[1]=E(_=>m(i)(m(c).current),["prevent"]))},{default:R(()=>[G(H(m(c).current),1)]),_:1})]),_:1},8,["tooltip"]),C(s,{tooltip:m(g)?"Copied !":"Copy next OTP",position:"bottom","flex-1":""},{default:R(()=>[C(v,{"data-test-id":"next-otp","w-full":"","important:h-12":"","important:rounded-l-none":"",onClick:h[2]||(h[2]=E(_=>m(n)(m(c).next),["prevent"]))},{default:R(()=>[G(H(m(c).next),1)]),_:1})]),_:1},8,["tooltip"])])])}}}),tt={style:{"max-width":"350px"}},rt={style:{"text-align":"center"}},ot={"mt-4":"",flex:"","flex-col":"","items-center":"","justify-center":"","gap-3":""},it={style:{"max-width":"350px"}},nt=W({__name:"otp-code-generator-and-validator",setup(e){const r=me(),d=w(()=>r.value/1e3%30),u=ye(),i=ve(),t=xe(K());function n(){t.value=K()}const[g]=Se(()=>({previous:X({key:t.value,now:r.value-3e4}),current:X({key:t.value,now:r.value}),next:X({key:t.value,now:r.value+3e4})}),{throttle:500}),c=w(()=>Qe({secret:t.value})),{qrcode:b}=le({text:c,color:{background:w(()=>i.isDarkTheme?"#ffffff":"#00000000"),foreground:"#000000"},options:{width:210}}),h=[{message:"Secret should be a base32 string",validator:v=>v.toUpperCase().match(/^[A-Z234567]+$/)},{message:"Please set a secret",validator:v=>v!==""}];return(v,s)=>{const _=Ye,f=ie,l=ne,N=_e,B=Ue,S=ce;return o(),p(T,null,[a("div",tt,[C(N,{value:m(t),"onUpdate:value":s[0]||(s[0]=z=>be(t)?t.value=z:null),label:"Secret",placeholder:"Paste your TOTP secret...","mb-5":"","validation-rules":h},{suffix:R(()=>[C(l,{tooltip:"Generate a new random secret"},{default:R(()=>[C(f,{circle:"",variant:"text",size:"small",onClick:n},{default:R(()=>[C(_)]),_:1})]),_:1})]),_:1},8,["value"]),a("div",null,[C(et,{tokens:m(g)},null,8,["tokens"]),C(B,{percentage:100*m(d)/30,color:m(u).primaryColor,"show-indicator":!1},null,8,["percentage","color"]),a("div",rt," Next in "+H(String(Math.floor(30-m(d))).padStart(2,"0"))+"s ",1)]),a("div",ot,[C(S,{src:m(b)},null,8,["src"]),C(f,{href:m(c),target:"_blank"},{default:R(()=>[...s[1]||(s[1]=[G(" Open Key URI in new tab ",-1)])]),_:1},8,["href"])])]),a("div",it,[C(q,{label:"Secret in hexadecimal",value:m(se)(m(t)),readonly:"",placeholder:"Secret in hex will be displayed here","mb-5":""},null,8,["value"]),C(q,{label:"Epoch",value:Math.floor(m(r)/1e3).toString(),readonly:"","mb-5":"",placeholder:"Epoch in sec will be displayed here"},null,8,["value"]),s[2]||(s[2]=a("p",null,"Iteration",-1)),C(q,{value:String(m(Y)({now:m(r),timeStep:30})),readonly:"",label:"Count:","label-position":"left","label-width":"90px","label-align":"right",placeholder:"Iteration count will be displayed here"},null,8,["value"]),C(q,{value:m(Y)({now:m(r),timeStep:30}).toString(16).padStart(16,"0"),readonly:"",placeholder:"Iteration count in hex will be displayed here","label-position":"left","label-width":"90px","label-align":"right",label:"Padded hex:"},null,8,["value"])])],64)}}});const yt=Ce(nt,[["__scopeId","data-v-388f1b9b"]]);export{yt as default};
