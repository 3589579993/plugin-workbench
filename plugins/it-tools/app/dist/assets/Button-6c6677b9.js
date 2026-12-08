import{c as oe}from"./color-to-class-8578b472.js";import{D as u,aE as Re,E as O,d as ie,bc as Ee,ap as He,b3 as _e,o as h,e as C,R as B,x as T,aB as Ie,bg as se,ar as Fe,H as v,aF as l,aQ as re,aP as De,I as le,av as Ke,as as Me,K as Oe,a as F,a0 as Ne,M as r,aO as D,N as je,aJ as te,c as U,w as Ge,Q as x,i as ne,bh as Ve,S as K,aS as Qe,aT as We,T as qe,ay as Ae,F as ae,aU as Le,a_ as Ue}from"./index-2790f63b.js";import{u as Xe}from"./use-form-item-c675dfd6.js";import{i as N}from"./is-browser-fc34c9a6.js";const Ye=N&&"chrome"in window;N&&navigator.userAgent.includes("Firefox");const Je=N&&navigator.userAgent.includes("Safari")&&!Ye,{cubicBezierEaseInOut:g}=Re;function Ze({duration:e=".2s",delay:b=".1s"}={}){return[u("&.fade-in-width-expand-transition-leave-from, &.fade-in-width-expand-transition-enter-to",{opacity:1}),u("&.fade-in-width-expand-transition-leave-to, &.fade-in-width-expand-transition-enter-from",`
 opacity: 0!important;
 margin-left: 0!important;
 margin-right: 0!important;
 `),u("&.fade-in-width-expand-transition-leave-active",`
 overflow: hidden;
 transition:
 opacity ${e} ${g},
 max-width ${e} ${g} ${b},
 margin-left ${e} ${g} ${b},
 margin-right ${e} ${g} ${b};
 `),u("&.fade-in-width-expand-transition-enter-active",`
 overflow: hidden;
 transition:
 opacity ${e} ${g} ${b},
 max-width ${e} ${g},
 margin-left ${e} ${g},
 margin-right ${e} ${g};
 `)]}var eo=O("base-wave",`
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 border-radius: inherit;
`),oo=ie({name:"BaseWave",props:{clsPrefix:{type:String,required:!0}},setup(e){Ee("-base-wave",eo,Ie(e,"clsPrefix"));const b=T(null),p=T(!1);let d=null;return He(()=>{d!==null&&window.clearTimeout(d)}),{active:p,selfRef:b,play(){d!==null&&(window.clearTimeout(d),p.value=!1,d=null),_e(()=>{b.value?.offsetHeight,p.value=!0,d=window.setTimeout(()=>{p.value=!1,d=null},1e3)})}}},render(){const{clsPrefix:e}=this;return h(),C("div",{ref:"selfRef","aria-hidden":!0,class:B([`${e}-base-wave`,this.active&&`${e}-base-wave--active`])},null,2)}});function S(e){return se(e,[255,255,255,.16])}function M(e){return se(e,[0,0,0,.12])}const ro=Fe("n-button-group");var to=u([O("button",`
 margin: 0;
 font-weight: var(--n-font-weight);
 line-height: 1;
 font-family: inherit;
 padding: var(--n-padding);
 height: var(--n-height);
 font-size: var(--n-font-size);
 border-radius: var(--n-border-radius);
 color: var(--n-text-color);
 background-color: var(--n-color);
 width: var(--n-width);
 white-space: nowrap;
 outline: none;
 position: relative;
 z-index: auto;
 border: none;
 display: inline-flex;
 flex-wrap: nowrap;
 flex-shrink: 0;
 align-items: center;
 justify-content: center;
 user-select: none;
 -webkit-user-select: none;
 text-align: center;
 cursor: pointer;
 text-decoration: none;
 transition:
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 opacity .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 `,[v("color",[l("border",{borderColor:"var(--n-border-color)"}),v("disabled",[l("border",{borderColor:"var(--n-border-color-disabled)"})]),re("disabled",[u("&:focus",[l("state-border",{borderColor:"var(--n-border-color-focus)"})]),u("&:hover",[l("state-border",{borderColor:"var(--n-border-color-hover)"})]),u("&:active",[l("state-border",{borderColor:"var(--n-border-color-pressed)"})]),v("pressed",[l("state-border",{borderColor:"var(--n-border-color-pressed)"})])])]),v("disabled",{backgroundColor:"var(--n-color-disabled)",color:"var(--n-text-color-disabled)"},[l("border",{border:"var(--n-border-disabled)"})]),re("disabled",[u("&:focus",{backgroundColor:"var(--n-color-focus)",color:"var(--n-text-color-focus)"},[l("state-border",{border:"var(--n-border-focus)"})]),u("&:hover",{backgroundColor:"var(--n-color-hover)",color:"var(--n-text-color-hover)"},[l("state-border",{border:"var(--n-border-hover)"})]),u("&:active",{backgroundColor:"var(--n-color-pressed)",color:"var(--n-text-color-pressed)"},[l("state-border",{border:"var(--n-border-pressed)"})]),v("pressed",{backgroundColor:"var(--n-color-pressed)",color:"var(--n-text-color-pressed)"},[l("state-border",{border:"var(--n-border-pressed)"})])]),v("loading","cursor: wait;"),O("base-wave",`
 pointer-events: none;
 top: 0;
 right: 0;
 bottom: 0;
 left: 0;
 animation-iteration-count: 1;
 animation-duration: var(--n-ripple-duration);
 animation-timing-function: var(--n-bezier-ease-out), var(--n-bezier-ease-out);
 `,[v("active",{zIndex:1,animationName:"button-wave-spread, button-wave-opacity"})]),N&&"MozBoxSizing"in document.createElement("div").style?u("&::moz-focus-inner",{border:0}):null,l("border, state-border",`
 position: absolute;
 left: 0;
 top: 0;
 right: 0;
 bottom: 0;
 border-radius: inherit;
 transition: border-color .3s var(--n-bezier);
 pointer-events: none;
 `),l("border",`
 border: var(--n-border);
 `),l("state-border",`
 border: var(--n-border);
 border-color: #0000;
 z-index: 1;
 `),l("icon",`
 margin: var(--n-icon-margin);
 margin-left: 0;
 height: var(--n-icon-size);
 width: var(--n-icon-size);
 max-width: var(--n-icon-size);
 font-size: var(--n-icon-size);
 position: relative;
 flex-shrink: 0;
 `,[O("icon-slot",`
 height: var(--n-icon-size);
 width: var(--n-icon-size);
 position: absolute;
 left: 0;
 top: 50%;
 transform: translateY(-50%);
 display: flex;
 align-items: center;
 justify-content: center;
 `,[De({top:"50%",originalTransform:"translateY(-50%)"})]),Ze()]),l("content",`
 display: flex;
 align-items: center;
 flex-wrap: nowrap;
 min-width: 0;
 `,[u("~",[l("icon",{margin:"var(--n-icon-margin)",marginRight:0})])]),v("block",`
 display: flex;
 width: 100%;
 `),v("dashed",[l("border, state-border",{borderStyle:"dashed !important"})]),v("disabled",{cursor:"not-allowed",opacity:"var(--n-opacity-disabled)"})]),u("@keyframes button-wave-spread",{from:{boxShadow:"0 0 0.5px 0 var(--n-ripple-color)"},to:{boxShadow:"0 0 0.5px 4.5px var(--n-ripple-color)"}}),u("@keyframes button-wave-opacity",{from:{opacity:"var(--n-wave-opacity)"},to:{opacity:0}})]);const no={...le.props,color:String,textColor:String,text:Boolean,block:Boolean,loading:Boolean,disabled:Boolean,circle:Boolean,size:String,ghost:Boolean,round:Boolean,secondary:Boolean,tertiary:Boolean,quaternary:Boolean,strong:Boolean,focusable:{type:Boolean,default:!0},keyboard:{type:Boolean,default:!0},tag:{type:String,default:"button"},type:{type:String,default:"default"},dashed:Boolean,renderIcon:Function,iconPlacement:{type:String,default:"left"},attrType:{type:String,default:"button"},bordered:{type:Boolean,default:!0},onClick:[Function,Array],nativeFocusBehavior:{type:Boolean,default:!Je},spinProps:Object},ao=ie({name:"Button",props:no,slots:Object,setup(e){const b=T(null),p=T(null),d=T(!1),w=Ke(()=>!e.quaternary&&!e.tertiary&&!e.secondary&&!e.text&&(!e.color||e.ghost||e.dashed)&&e.bordered),de=Me(ro,{}),{inlineThemeDisabled:X,mergedClsPrefixRef:j,mergedRtlRef:ce,mergedComponentPropsRef:ue}=Oe(e),{mergedSizeRef:G}=Xe({},{defaultSize:"medium",mergedSize:t=>{const{size:f}=e;if(f)return f;const{size:o}=de;if(o)return o;const{mergedSize:P}=t||{};if(P)return P.value;const k=ue?.value?.Button?.size;return k||"medium"}}),V=F(()=>e.focusable&&!e.disabled),be=t=>{V.value||t.preventDefault(),!e.nativeFocusBehavior&&(t.preventDefault(),!e.disabled&&V.value&&b.value?.focus({preventScroll:!0}))},fe=t=>{if(!e.disabled&&!e.loading){const{onClick:f}=e;f&&Le(f,t),e.text||p.value?.play()}},he=t=>{switch(t.key){case"Enter":if(!e.keyboard)return;d.value=!1}},ve=t=>{switch(t.key){case"Enter":if(!e.keyboard||e.loading){t.preventDefault();return}d.value=!0}},pe=()=>{d.value=!1},ye=le("Button","-button",to,Ue,e,j),me=Ne("Button",ce,j),Y=F(()=>{const{common:{cubicBezierEaseInOut:t,cubicBezierEaseOut:f},self:o}=ye.value,{rippleDuration:P,opacityDisabled:k,fontWeight:R,fontWeightStrong:Q}=o,y=G.value,{dashed:E,type:z,ghost:W,text:m,color:a,round:H,circle:q,textColor:$,secondary:xe,tertiary:Z,quaternary:ge,strong:Ce}=e,we={"--n-font-weight":Ce?Q:R};let i={"--n-color":"initial","--n-color-hover":"initial","--n-color-pressed":"initial","--n-color-focus":"initial","--n-color-disabled":"initial","--n-ripple-color":"initial","--n-text-color":"initial","--n-text-color-hover":"initial","--n-text-color-pressed":"initial","--n-text-color-focus":"initial","--n-text-color-disabled":"initial"};const _=z==="tertiary",ee=z==="default",n=_?"default":z;if(m){const s=$||a;i={"--n-color":"#0000","--n-color-hover":"#0000","--n-color-pressed":"#0000","--n-color-focus":"#0000","--n-color-disabled":"#0000","--n-ripple-color":"#0000","--n-text-color":s||o[r("textColorText",n)],"--n-text-color-hover":s?S(s):o[r("textColorTextHover",n)],"--n-text-color-pressed":s?M(s):o[r("textColorTextPressed",n)],"--n-text-color-focus":s?S(s):o[r("textColorTextHover",n)],"--n-text-color-disabled":s||o[r("textColorTextDisabled",n)]}}else if(W||E){const s=$||a;i={"--n-color":"#0000","--n-color-hover":"#0000","--n-color-pressed":"#0000","--n-color-focus":"#0000","--n-color-disabled":"#0000","--n-ripple-color":a||o[r("rippleColor",n)],"--n-text-color":s||o[r("textColorGhost",n)],"--n-text-color-hover":s?S(s):o[r("textColorGhostHover",n)],"--n-text-color-pressed":s?M(s):o[r("textColorGhostPressed",n)],"--n-text-color-focus":s?S(s):o[r("textColorGhostHover",n)],"--n-text-color-disabled":s||o[r("textColorGhostDisabled",n)]}}else if(xe){const s=ee?o.textColor:_?o.textColorTertiary:o[r("color",n)],c=a||s,I=z!=="default"&&z!=="tertiary";i={"--n-color":I?D(c,{alpha:Number(o.colorOpacitySecondary)}):o.colorSecondary,"--n-color-hover":I?D(c,{alpha:Number(o.colorOpacitySecondaryHover)}):o.colorSecondaryHover,"--n-color-pressed":I?D(c,{alpha:Number(o.colorOpacitySecondaryPressed)}):o.colorSecondaryPressed,"--n-color-focus":I?D(c,{alpha:Number(o.colorOpacitySecondaryHover)}):o.colorSecondaryHover,"--n-color-disabled":o.colorSecondary,"--n-ripple-color":"#0000","--n-text-color":c,"--n-text-color-hover":c,"--n-text-color-pressed":c,"--n-text-color-focus":c,"--n-text-color-disabled":c}}else if(Z||ge){const s=ee?o.textColor:_?o.textColorTertiary:o[r("color",n)],c=a||s;Z?(i["--n-color"]=o.colorTertiary,i["--n-color-hover"]=o.colorTertiaryHover,i["--n-color-pressed"]=o.colorTertiaryPressed,i["--n-color-focus"]=o.colorSecondaryHover,i["--n-color-disabled"]=o.colorTertiary):(i["--n-color"]=o.colorQuaternary,i["--n-color-hover"]=o.colorQuaternaryHover,i["--n-color-pressed"]=o.colorQuaternaryPressed,i["--n-color-focus"]=o.colorQuaternaryHover,i["--n-color-disabled"]=o.colorQuaternary),i["--n-ripple-color"]="#0000",i["--n-text-color"]=c,i["--n-text-color-hover"]=c,i["--n-text-color-pressed"]=c,i["--n-text-color-focus"]=c,i["--n-text-color-disabled"]=c}else i={"--n-color":a||o[r("color",n)],"--n-color-hover":a?S(a):o[r("colorHover",n)],"--n-color-pressed":a?M(a):o[r("colorPressed",n)],"--n-color-focus":a?S(a):o[r("colorFocus",n)],"--n-color-disabled":a||o[r("colorDisabled",n)],"--n-ripple-color":a||o[r("rippleColor",n)],"--n-text-color":$||(a?o.textColorPrimary:_?o.textColorTertiary:o[r("textColor",n)]),"--n-text-color-hover":$||(a?o.textColorHoverPrimary:o[r("textColorHover",n)]),"--n-text-color-pressed":$||(a?o.textColorPressedPrimary:o[r("textColorPressed",n)]),"--n-text-color-focus":$||(a?o.textColorFocusPrimary:o[r("textColorFocus",n)]),"--n-text-color-disabled":$||(a?o.textColorDisabledPrimary:o[r("textColorDisabled",n)])};let A={"--n-border":"initial","--n-border-hover":"initial","--n-border-pressed":"initial","--n-border-focus":"initial","--n-border-disabled":"initial"};m?A={"--n-border":"none","--n-border-hover":"none","--n-border-pressed":"none","--n-border-focus":"none","--n-border-disabled":"none"}:A={"--n-border":o[r("border",n)],"--n-border-hover":o[r("borderHover",n)],"--n-border-pressed":o[r("borderPressed",n)],"--n-border-focus":o[r("borderFocus",n)],"--n-border-disabled":o[r("borderDisabled",n)]};const{[r("height",y)]:L,[r("fontSize",y)]:ze,[r("padding",y)]:$e,[r("paddingRound",y)]:Se,[r("iconSize",y)]:Be,[r("borderRadius",y)]:Pe,[r("iconMargin",y)]:ke,waveOpacity:Te}=o;return{"--n-bezier":t,"--n-bezier-ease-out":f,"--n-ripple-duration":P,"--n-opacity-disabled":k,"--n-wave-opacity":Te,...we,...i,...A,...{"--n-width":q&&!m?L:"initial","--n-height":m?"initial":L,"--n-font-size":ze,"--n-padding":q||m?"initial":H?Se:$e,"--n-icon-size":Be,"--n-icon-margin":ke,"--n-border-radius":m?"initial":q||H?L:Pe}}}),J=X?je("button",F(()=>{let t="";const{dashed:f,type:o,ghost:P,text:k,color:R,round:Q,circle:y,textColor:E,secondary:z,tertiary:W,quaternary:m,strong:a}=e;f&&(t+="a"),P&&(t+="b"),k&&(t+="c"),Q&&(t+="d"),y&&(t+="e"),z&&(t+="f"),W&&(t+="g"),m&&(t+="h"),a&&(t+="i"),R&&(t+=`j${oe(R)}`),E&&(t+=`k${oe(E)}`);const{value:H}=G;return t+=`l${H[0]}`,t+=`m${o[0]}`,t}),Y,e):void 0;return{selfElRef:b,waveElRef:p,mergedClsPrefix:j,mergedFocusable:V,mergedSize:G,showBorder:w,enterPressed:d,rtlEnabled:me,handleMousedown:be,handleKeydown:ve,handleBlur:pe,handleKeyup:he,handleClick:fe,customColorCssVars:F(()=>{const{color:t}=e;if(!t)return null;const f=S(t);return{"--n-border-color":t,"--n-border-color-hover":f,"--n-border-color-pressed":M(t),"--n-border-color-focus":f,"--n-border-color-disabled":t}}),cssVars:X?void 0:Y,themeClass:J?.themeClass,onRender:J?.onRender}},render(){const{mergedClsPrefix:e,tag:b,onRender:p}=this;p?.();const d=te(this.$slots.default,w=>w&&(h(),C("span",{class:B(`${e}-button__content`)},[x(()=>w)],2)));return h(),U(b,{ref:"selfElRef",class:B([this.themeClass,`${e}-button`,`${e}-button--${this.type}-type`,`${e}-button--${this.mergedSize}-type`,this.rtlEnabled&&`${e}-button--rtl`,this.disabled&&`${e}-button--disabled`,this.block&&`${e}-button--block`,this.enterPressed&&`${e}-button--pressed`,!this.text&&this.dashed&&`${e}-button--dashed`,this.color&&`${e}-button--color`,this.secondary&&`${e}-button--secondary`,this.loading&&`${e}-button--loading`,this.ghost&&`${e}-button--ghost`]),tabindex:this.mergedFocusable?0:-1,type:this.attrType,style:K(this.cssVars),disabled:this.disabled,onClick:this.handleClick,onBlur:this.handleBlur,onMousedown:this.handleMousedown,onKeyup:this.handleKeyup,onKeydown:this.handleKeydown},{default:Ge(()=>[x(()=>this.iconPlacement==="right"&&d),ne(Ve,{width:!0},{default:()=>te(this.$slots.icon,w=>(this.loading||this.renderIcon||w)&&(h(),C("span",{class:B(`${e}-button__icon`),style:K({margin:Qe(this.$slots.default)?"0":""})},[ne(We,null,{default:()=>this.loading?(h(),U(qe,Ae({clsPrefix:e,key:"loading",class:`${e}-icon-slot`,strokeWidth:20},this.spinProps),null,16,["clsPrefix","class"])):(h(),C("div",{key:"icon",class:B(`${e}-icon-slot`),role:"none"},[this.renderIcon?(h(),C(ae,{key:0},[x(()=>this.renderIcon())],64)):(h(),C(ae,{key:1},[x(()=>w)],64))],2))},1024)],6)))},1024),x(()=>this.iconPlacement==="left"&&d),this.text?x(()=>null):(h(),U(oo,{key:0,ref:"waveElRef",clsPrefix:e},null,8,["clsPrefix"])),this.showBorder?(h(),C("div",{key:2,"aria-hidden":!0,class:B(`${e}-button__border`),style:K(this.customColorCssVars)},null,6)):x(()=>null),this.showBorder?(h(),C("div",{key:4,"aria-hidden":!0,class:B(`${e}-button__state-border`),style:K(this.customColorCssVars)},null,6)):x(()=>null)]),_:2},1032,["class","tabindex","type","style","disabled","onClick","onBlur","onMousedown","onKeyup","onKeydown"])}}),bo=ao;export{ao as B,bo as X,ro as b,Je as i};
