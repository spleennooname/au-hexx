(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))n(o);new MutationObserver(o=>{for(const i of o)if(i.type==="childList")for(const c of i.addedNodes)c.tagName==="LINK"&&c.rel==="modulepreload"&&n(c)}).observe(document,{childList:!0,subtree:!0});function r(o){const i={};return o.integrity&&(i.integrity=o.integrity),o.referrerPolicy&&(i.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?i.credentials="include":o.crossOrigin==="anonymous"?i.credentials="omit":i.credentials="same-origin",i}function n(o){if(o.ep)return;o.ep=!0;const i=r(o);fetch(o.href,i)}})();var $e=`precision highp float;

uniform float uTime;

attribute vec3 position;

varying vec3 vCameraPos;\r
varying mat3 vRotation;\r
varying vec3 vOffset;\r
varying vec2 vPrism;

#define time uTime\r
#define PI 3.1415

mat3 rotateX(float rad) {\r
    float c = cos(rad);\r
    float s = sin(rad);\r
    return mat3(1., 0., 0., 0., c, -s, 0., s, c);\r
}

mat3 rotateY(float rad) {\r
    float c = cos(rad);\r
    float s = sin(rad);\r
    return mat3(c, 0., -s, 0., 1., 0., s, 0., c);\r
}

mat3 rotateZ(float rad) {\r
    float c = cos(rad);\r
    float s = sin(rad);\r
    return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);\r
}

void main() {\r
    float xt = floor(time * .5) + clamp(fract(time * .5), 0., 1.);\r
    float yt = floor(time * .5) + clamp(fract(time * .5), 0., 1.);

    float zt = time * 0.4;

    vRotation = rotateX(xt * PI * .25) * rotateY(yt * PI * .25) * rotateZ(zt * PI);

    vCameraPos = vec3(\r
            -10.,\r
            -5.,\r
            cos(time)\r
        );

    
    float mt = time * 1e-3;

    vOffset = vec3(\r
            sin(mt * .95) + .5,\r
            cos(mt * .95) + .25,\r
            sin(mt * .95) + .25\r
        );

    vPrism = vec2(\r
            0.5 + 0.5 * cos(mt),\r
            0.5 + 0.5 * sin(mt)\r
        );

    gl_Position = vec4(position, 1.0);\r
}`,rn=`precision highp float;\r
precision highp int;

uniform sampler2D uPatternTexture;

uniform vec2 uResolution;\r
uniform float uTime;

varying vec3 vCameraPos;\r
varying mat3 vRotation;\r
varying vec3 vOffset;\r
varying vec2 vPrism;

#define R uResolution\r
#define time uTime

#define PI 3.141

#define LOOK_AT vec3(0., 0., 0.)\r
#define UP vec3(0., 0., 2.)

#define COLOR_GLOW vec4(0.9686, 0.6196, 0.0196, 1.0)\r
#define COLOR_BACKGROUND vec4(0.8627, 0.3804, 0.0588, 1.0)

#define MIN_DIST 5.

#define FAR_EXIT 30.\r
#define MAX_STEPS 32

#define FOV 54.

#define PORTRAIT_ASPECT .75

#define LIGHT_DIR normalize(vec3(-.7, .3, .65))\r
#define SHADOW_TINT vec3(.22, .08, .16)\r
#define COLOR_SPECULAR vec3(1., .72, .2)

vec4 tunnel(sampler2D texture, vec2 uv, float t) {\r
    vec2 p = -1.0 + 2.0 * uv;

    t *= 0.2;

    p += vec2(cos(t), sin(t)) * .25;

    float\r
    a = atan(p.y, p.x),\r
    r = length(p);

    vec2 newUv = vec2(\r
            1.0 / r + t,\r
            a * 2. / PI + t\r
        );

    return (1. - texture2D(texture, newUv)) * 0.025 * r * r;\r
}

float sdHexPrism(vec3 p, vec2 h) {\r
    vec3 q = abs(p);\r
    float x = 0.5;\r
    float y = 0.5;\r
    return max(q.z - h.y, max((q.x * x + q.y * y), q.y) - h.x);\r
}

float map(vec3 p) {\r
    p = abs(p * vRotation + vec3(0.0, 0., -1.5));\r
    p -= vOffset;

    p = abs(p * vRotation + vec3(0.0, 0., -3.5));\r
    p -= vOffset;

    p = abs(p * vRotation + vec3(0.0, 0., -0.5));\r
    p -= vOffset;

    return sdHexPrism(p, vPrism);\r
}

vec3 calcGradient(in vec3 p) {\r
    
    
    vec2 e = vec2(.0025, -.0025);\r
    return (\r
        e.xyy * map(p + e.xyy) +\r
            e.yyx * map(p + e.yyx) +\r
            e.yxy * map(p + e.yxy) +\r
            e.xxx * map(p + e.xxx)\r
    ) / (4. * e.x * e.x);\r
}

vec3 calcNormal(in vec3 p) {\r
    return normalize(calcGradient(p));\r
}

float calcOcclusion(vec3 p, vec3 n, float slope) {\r
    float occlusion = 0., weight = 1.;\r
    for (int i = 1; i <= 5; i++) {\r
        float h = .14 * float(i);\r
        occlusion += max(h * slope - map(p + n * h), 0.) * weight;\r
        weight *= .7;\r
    }\r
    return clamp(1. - 1.4 * occlusion, 0., 1.);\r
}

vec3 addDepth(vec3 color, vec3 p, vec3 n, float slope, vec3 rd, float t) {\r
    float ao = calcOcclusion(p, n, slope);\r
    float diffuse = .5 + .5 * dot(n, LIGHT_DIR);\r
    float shade = ao * mix(.45, 1.65, diffuse * diffuse);\r
    float specular = pow(max(dot(n, normalize(LIGHT_DIR - rd)), 0.), 24.) * ao;

    vec3 lit = color * mix(SHADOW_TINT, vec3(1.), shade)\r
        + specular * COLOR_SPECULAR * (.08 + .5 * color);

    
    return lit * (1. - .25 * smoothstep(9., 18., t));\r
}

struct Ray {\r
    vec3 org;\r
    vec3 dir;\r
};

Ray castRay(vec3 center, vec3 lookAt, vec3 up, vec2 uv, float fov, float aspect) {\r
    Ray ray;

    ray.org = center;

    vec3 dir = normalize(lookAt - center);

    up = normalize(up - dir * dot(dir, up));

    vec3 right = cross(dir, up);

    uv = 2. * uv - 1.;

    fov *= PI / 100.;\r
    float tn = tan(fov / 2.);

    
    vec2 extent = aspect > 1. ? vec2(aspect, 1.) : vec2(1., 1. / aspect);

    ray.dir = normalize(dir + tn * (right * uv.x * extent.x + up * uv.y * extent.y));

    return ray;\r
}

vec4 selfReflect(vec3 ro, vec3 rd) {\r
    vec4 col = vec4(0.);

    float d,\r
    minDist = MIN_DIST,\r
    dist = 1e-2;

    vec3 p;

    for (int i = 0; i < 16; i++) {\r
        p = ro + dist * rd;\r
        d = map(p);\r
        if (dist > FAR_EXIT) break;\r
        dist += d;\r
        minDist = min(minDist, d);\r
    }

    if (d < MIN_DIST) {\r
        vec3\r
        n = calcNormal(p),\r
        r = reflect(rd, n);\r
        vec4 refl = vec4(r, 1.) * COLOR_BACKGROUND;\r
        float rf = 1. - abs(dot(rd, n)) * 1.;\r
        col = rf * refl * rf;\r
    } else {\r
        col = vec4(rd, 1.) * COLOR_BACKGROUND + (1e-2 / minDist) * COLOR_GLOW;\r
    }\r
    return clamp(col, 0., 1.);\r
}

vec4 renderScene(vec3 ro, vec3 rd) {\r
    vec4 col = vec4(0);\r
    vec3 p;

    float\r
    t = 0.0,\r
    d = 0.0,\r
    minDist = MIN_DIST;

    float ac = 0.;

    for (int i = 0; i < MAX_STEPS; i++) {\r
        p = ro + t * rd;\r
        d = map(p);\r
        ac += exp(-d);\r
        if (t > FAR_EXIT) break;\r
        t += d;\r
        minDist = min(minDist, d);\r
    }

    
    

    if (d < MIN_DIST) {\r
        vec3\r
        g = calcGradient(p),\r
        n = normalize(g),\r
        r = reflect(rd, n);

        vec4 refl = selfReflect(p, r);\r
        float rf = 1.0 - abs(dot(rd, n));\r
        col = ac * refl * rf * rf;

        
        float surface = 1. - smoothstep(.02, .2, abs(d));\r
        vec3 base = clamp(col.rgb, 0., 1.);\r
        col.rgb = mix(base, addDepth(base, p, n, length(g), rd, t), surface);\r
    }\r
    else\r
    {\r
        col = (0.05 / minDist) * COLOR_GLOW;\r
    }\r
    return max(col, 0.);\r
}

void main() {\r
    
    
    
    float aspect = R.x / R.y;\r
    float frameAspect = max(aspect, PORTRAIT_ASPECT);\r
    vec2 uv = .5 + (gl_FragCoord.xy / R.xy - .5) * vec2(aspect / frameAspect, 1.);

    Ray ray = castRay(vCameraPos, LOOK_AT, UP, uv, FOV, frameAspect);

    vec4 ct = tunnel(uPatternTexture, uv, time);

    vec4 cr = renderScene(ray.org, ray.dir);

    gl_FragColor = max( cr + ct, 0.);\r
}`,nn=`precision highp float;

uniform sampler2D newTexture;\r
uniform sampler2D oldTexture;

uniform vec2 uResolution;\r
uniform float uPersistence;

#define R uResolution

void main() {\r
    vec2 uv = gl_FragCoord.xy / R.xy;\r
    gl_FragColor = mix(\r
            texture2D(newTexture, uv),\r
            texture2D(oldTexture, uv),\r
            uPersistence\r
        );\r
}`,on=`precision highp float;

uniform sampler2D uTexture;

uniform vec2 uResolution;

#define R uResolution

void main() {\r
    vec2 uv = gl_FragCoord.xy / R.xy;\r
    gl_FragColor = texture2D(uTexture, uv);\r
}`;const an=Math.min(window.devicePixelRatio,1.25);function He(e,t,r,n){return new(r||(r=Promise))(function(o,i){function c(f){try{s(n.next(f))}catch(u){i(u)}}function a(f){try{s(n.throw(f))}catch(u){i(u)}}function s(f){var u;f.done?o(f.value):(u=f.value,u instanceof r?u:new r(function(l){l(u)})).then(c,a)}s((n=n.apply(e,t||[])).next())})}const sn=["geforce 320m","geforce 8600","geforce 8600m gt","geforce 8800 gs","geforce 8800 gt","geforce 9400","geforce 9400m g","geforce 9400m","geforce 9600m gt","geforce 9600m","geforce fx go5200","geforce gt 120","geforce gt 130","geforce gt 330m","geforce gtx 285","google swiftshader","intel g41","intel g45","intel gma 4500mhd","intel gma x3100","intel hd 3000","intel q45","legacy","mali-2","mali-3","mali-4","quadro fx 1500","quadro fx 4","quadro fx 5","radeon hd 2400","radeon hd 2600","radeon hd 4670","radeon hd 4850","radeon hd 4870","radeon hd 5670","radeon hd 5750","radeon hd 6290","radeon hd 6300","radeon hd 6310","radeon hd 6320","radeon hd 6490m","radeon hd 6630m","radeon hd 6750m","radeon hd 6770m","radeon hd 6970m","sgx 543","sgx543"];function Nt(e){return e=e.toLowerCase().replace(/.*angle ?\((.+)\)(?: on vulkan [0-9.]+)?$/i,"$1").replace(/\s(\d{1,2}gb|direct3d.+$)|\(r\)| \([^)]+\)$/g,"").replace(/(?:vulkan|opengl) \d+\.\d+(?:\.\d+)?(?: \((.*)\))?/,"$1")}const Wt=typeof window>"u",O=(()=>{if(Wt)return;const{userAgent:e,platform:t,maxTouchPoints:r}=window.navigator,n=/(iphone|ipod|ipad)/i.test(e),o=t==="iPad"||t==="MacIntel"&&r>0&&!window.MSStream;return{isIpad:o,isMobile:/android/i.test(e)||n||o,isSafari12:/Version\/12.+Safari/.test(e),isFirefox:/Firefox/.test(e)}})();function cn(e,t,r){if(!r)return[t];const n=function(f){const u=`
    precision highp float;
    attribute vec3 aPosition;
    varying float vvv;
    void main() {
      vvv = 0.31622776601683794;
      gl_Position = vec4(aPosition, 1.0);
    }
  `,l=`
    precision highp float;
    varying float vvv;
    void main() {
      vec4 enc = vec4(1.0, 255.0, 65025.0, 16581375.0) * vvv;
      enc = fract(enc);
      enc -= enc.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
      gl_FragColor = enc;
    }
  `,m=f.createShader(35633),x=f.createShader(35632),d=f.createProgram();if(!(x&&m&&d))return;f.shaderSource(m,u),f.shaderSource(x,l),f.compileShader(m),f.compileShader(x),f.attachShader(d,m),f.attachShader(d,x),f.linkProgram(d),f.detachShader(d,m),f.detachShader(d,x),f.deleteShader(m),f.deleteShader(x),f.useProgram(d);const y=f.createBuffer();f.bindBuffer(34962,y),f.bufferData(34962,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),35044);const T=f.getAttribLocation(d,"aPosition");f.vertexAttribPointer(T,3,5126,!1,0,0),f.enableVertexAttribArray(T),f.clearColor(1,1,1,1),f.clear(16384),f.viewport(0,0,1,1),f.drawArrays(4,0,3);const h=new Uint8Array(4);return f.readPixels(0,0,1,1,6408,5121,h),f.deleteProgram(d),f.deleteBuffer(y),h.join("")}(e),o="801621810",i="8016218135",c="80162181161",a=O!=null&&O.isIpad?[["a7",c,12],["a8",i,15],["a8x",i,15],["a9",i,15],["a9x",i,15],["a10",i,15],["a10x",i,15],["a12",o,15],["a12x",o,15],["a12z",o,15],["a14",o,15],["a15",o,15],["m1",o,15],["m2",o,15]]:[["a7",c,12],["a8",i,12],["a9",i,15],["a10",i,15],["a11",o,15],["a12",o,15],["a13",o,15],["a14",o,15],["a15",o,15],["a16",o,15],["a17",o,15]];let s;return n==="80162181255"?s=a.filter(([,,f])=>f>=14):(s=a.filter(([,f])=>f===n),s.length||(s=a)),s.map(([f])=>`apple ${f} gpu`)}class Dt extends Error{constructor(t){super(t),Object.setPrototypeOf(this,new.target.prototype)}}const ke=[],Bt=[];function fn(e,t){if(e===t)return 0;const r=e;e.length>t.length&&(e=t,t=r);let n=e.length,o=t.length;for(;n>0&&e.charCodeAt(~-n)===t.charCodeAt(~-o);)n--,o--;let i,c=0;for(;c<n&&e.charCodeAt(c)===t.charCodeAt(c);)c++;if(n-=c,o-=c,n===0)return o;let a,s,f=0,u=0,l=0;for(;u<n;)Bt[u]=e.charCodeAt(c+u),ke[u]=++u;for(;l<o;)for(i=t.charCodeAt(c+l),a=l++,f=l,u=0;u<n;u++)s=i===Bt[u]?a:a+1,a=ke[u],f=ke[u]=a>f?s>f?f+1:s:s>a?a+1:s;return f}function un(e){return e!=null}const ln=({mobileTiers:e=[0,15,30,60],desktopTiers:t=[0,15,30,60],override:r={},glContext:n,failIfMajorPerformanceCaveat:o=!1,benchmarksURL:i="https://unpkg.com/detect-gpu@5.0.54/dist/benchmarks"}={})=>He(void 0,void 0,void 0,function*(){const c={};if(Wt)return{tier:0,type:"SSR"};const{isIpad:a=!!(O!=null&&O.isIpad),isMobile:s=!!(O!=null&&O.isMobile),screenSize:f=window.screen,loadBenchmarks:u=b=>He(void 0,void 0,void 0,function*(){const p=yield fetch(`${i}/${b}`).then(R=>R.json());if(parseInt(p.shift().split(".")[0],10)<4)throw new Dt("Detect GPU benchmark data is out of date. Please update to version 4x");return p})}=r;let{renderer:l}=r;const m=(b,p,R,B,M)=>({device:M,fps:B,gpu:R,isMobile:s,tier:b,type:p});let x,d="";if(l)l=Nt(l),x=[l];else{const b=n||function(R,B=!1){const M={alpha:!1,antialias:!1,depth:!1,failIfMajorPerformanceCaveat:B,powerPreference:"high-performance",stencil:!1};R&&delete M.powerPreference;const J=window.document.createElement("canvas"),me=J.getContext("webgl",M)||J.getContext("experimental-webgl",M);return me??void 0}(O==null?void 0:O.isSafari12,o);if(!b)return m(0,"WEBGL_UNSUPPORTED");const p=O!=null&&O.isFirefox?null:b.getExtension("WEBGL_debug_renderer_info");if(l=p?b.getParameter(p.UNMASKED_RENDERER_WEBGL):b.getParameter(b.RENDERER),!l)return m(1,"FALLBACK");d=l,l=Nt(l),x=function(R,B,M){return B==="apple gpu"?cn(R,B,M):[B]}(b,l,s)}const y=(yield Promise.all(x.map(function(b){var p;return He(this,void 0,void 0,function*(){const R=(v=>{const L=s?["adreno","apple","mali-t","mali","nvidia","powervr","samsung"]:["intel","apple","amd","radeon","nvidia","geforce","adreno"];for(const G of L)if(v.includes(G))return G})(b);if(!R)return;const B=`${s?"m":"d"}-${R}${a?"-ipad":""}.json`,M=c[B]=(p=c[B])!==null&&p!==void 0?p:u(B);let J;try{J=yield M}catch(v){if(v instanceof Dt)throw v;return}const me=function(v){var L;const G=(v=v.replace(/\([^)]+\)/,"")).match(/\d+/)||v.match(/(\W|^)([A-Za-z]{1,3})(\W|$)/g);return(L=G==null?void 0:G.join("").replace(/\W|amd/g,""))!==null&&L!==void 0?L:""}(b);let ae=J.filter(([,v])=>v===me);ae.length||(ae=J.filter(([v])=>v.includes(b)));const Ft=ae.length;if(Ft===0)return;const jr=b.split(/[.,()\[\]/\s]/g).sort().filter((v,L,G)=>L===0||v!==G[L-1]).join(" ");let Ge,[qr,,,,Zr]=Ft>1?ae.map(v=>[v,fn(jr,v[2])]).sort(([,v],[,L])=>v-L)[0][0]:ae[0],ze=Number.MAX_VALUE;const{devicePixelRatio:Pt}=window,Jr=f.width*Pt*f.height*Pt;for(const v of Zr){const[L,G]=v,tn=L*G,It=Math.abs(Jr-tn);It<ze&&(ze=It,Ge=v)}if(!Ge)return;const[,,Qr,en]=Ge;return[ze,Qr,qr,en]})}))).filter(un).sort(([b=Number.MAX_VALUE,p],[R=Number.MAX_VALUE,B])=>b===R?p-B:b-R);if(!y.length){const b=sn.find(p=>l.includes(p));return b?m(0,"BLOCKLISTED",b):m(1,"FALLBACK",`${l} (${d})`)}const[,T,h,F]=y[0];if(T===-1)return m(0,"BLOCKLISTED",h,T,F);const P=s?e:t;let w=0;for(let b=0;b<P.length;b++)T>=P[b]&&(w=b);return m(w,"BENCHMARK",h,T,F)});/* @license twgl.js 5.5.4 Copyright (c) 2015, Gregg Tavares All Rights Reserved.
Available via the MIT license.
see: http://github.com/greggman/twgl.js for details */const st=5120,fe=5121,ct=5122,ft=5123,ut=5124,lt=5125,dt=5126,dn=32819,mn=32820,xn=33635,En=5131,yn=33640,bn=35899,Tn=35902,hn=36269,_n=34042,Kt={};{const e=Kt;e[st]=Int8Array,e[fe]=Uint8Array,e[ct]=Int16Array,e[ft]=Uint16Array,e[ut]=Int32Array,e[lt]=Uint32Array,e[dt]=Float32Array,e[dn]=Uint16Array,e[mn]=Uint16Array,e[xn]=Uint16Array,e[En]=Uint16Array,e[yn]=Uint32Array,e[bn]=Uint32Array,e[Tn]=Uint32Array,e[hn]=Uint32Array,e[_n]=Uint32Array}function mt(e){if(e instanceof Int8Array)return st;if(e instanceof Uint8Array||e instanceof Uint8ClampedArray)return fe;if(e instanceof Int16Array)return ct;if(e instanceof Uint16Array)return ft;if(e instanceof Int32Array)return ut;if(e instanceof Uint32Array)return lt;if(e instanceof Float32Array)return dt;throw new Error("unsupported typed array type")}function Yt(e){if(e===Int8Array)return st;if(e===Uint8Array||e===Uint8ClampedArray)return fe;if(e===Int16Array)return ct;if(e===Uint16Array)return ft;if(e===Int32Array)return ut;if(e===Uint32Array)return lt;if(e===Float32Array)return dt;throw new Error("unsupported typed array type")}function jt(e){const t=Kt[e];if(!t)throw new Error("unknown gl type");return t}const Ae=typeof SharedArrayBuffer<"u"?function(t){return t&&t.buffer&&(t.buffer instanceof ArrayBuffer||t.buffer instanceof SharedArrayBuffer)}:function(t){return t&&t.buffer&&t.buffer instanceof ArrayBuffer};function qt(...e){console.error(...e)}function An(...e){console.warn(...e)}const Lt=new Map;function Pe(e,t){if(!e||typeof e!="object")return!1;let r=Lt.get(t);r||(r=new WeakMap,Lt.set(t,r));let n=r.get(e);if(n===void 0){const o=Object.prototype.toString.call(e);n=o.substring(8,o.length-1)===t,r.set(e,n)}return n}function pn(e,t){return typeof WebGLBuffer<"u"&&Pe(t,"WebGLBuffer")}function Zt(e,t){return typeof WebGLRenderbuffer<"u"&&Pe(t,"WebGLRenderbuffer")}function Ie(e,t){return typeof WebGLTexture<"u"&&Pe(t,"WebGLTexture")}function Rn(e,t){return typeof WebGLSampler<"u"&&Pe(t,"WebGLSampler")}const Jt=35044,Z=34962,vn=34963,Sn=34660,Fn=5120,Pn=5121,In=5122,Nn=5123,Dn=5124,Bn=5125,Qt=5126,er={attribPrefix:""};function Ln(e,t,r,n,o){e.bindBuffer(t,r),e.bufferData(t,n,o||Jt)}function tr(e,t,r,n){if(pn(e,t))return t;r=r||Z;const o=e.createBuffer();return Ln(e,r,o,t,n),o}function rr(e){return e==="indices"}function wn(e){return e===Int8Array||e===Uint8Array}function Un(e){return e.length?e:e.data}const Cn=/coord|texture/i,gn=/color|colour/i;function On(e,t){let r;if(Cn.test(e)?r=2:gn.test(e)?r=4:r=3,t%r>0)throw new Error(`Can not guess numComponents for attribute '${e}'. Tried ${r} but ${t} values is not evenly divisible by ${r}. You should specify it.`);return r}function Mn(e,t,r){return e.numComponents||e.size||On(t,r||Un(e).length)}function nr(e,t){if(Ae(e))return e;if(Ae(e.data))return e.data;Array.isArray(e)&&(e={data:e});let r=e.type?xt(e.type):void 0;return r||(rr(t)?r=Uint16Array:r=Float32Array),new r(e.data)}function Gn(e){return typeof e=="number"?e:e?Yt(e):Qt}function xt(e){return typeof e=="number"?jt(e):e||Float32Array}function zn(e,t){return{buffer:t.buffer,numValues:2*3*4,type:Gn(t.type),arrayType:xt(t.type)}}function $n(e,t){const r=t.data||t,n=xt(t.type),o=r*n.BYTES_PER_ELEMENT,i=e.createBuffer();return e.bindBuffer(Z,i),e.bufferData(Z,o,t.drawType||Jt),{buffer:i,numValues:r,type:Yt(n),arrayType:n}}function Hn(e,t,r){const n=nr(t,r);return{arrayType:n.constructor,buffer:tr(e,n,void 0,t.drawType),type:mt(n),numValues:0}}function kn(e,t){const r={};return Object.keys(t).forEach(function(n){if(!rr(n)){const o=t[n],i=o.attrib||o.name||o.attribName||er.attribPrefix+n;if(o.value){if(!Array.isArray(o.value)&&!Ae(o.value))throw new Error("array.value is not array or typedarray");r[i]={value:o.value}}else{let c;o.buffer&&o.buffer instanceof WebGLBuffer?c=zn:typeof o=="number"||typeof o.data=="number"?c=$n:c=Hn;const{buffer:a,type:s,numValues:f,arrayType:u}=c(e,o,n),l=o.normalize!==void 0?o.normalize:wn(u),m=Mn(o,n,f);r[i]={buffer:a,numComponents:m,type:s,normalize:l,stride:o.stride||0,offset:o.offset||0,divisor:o.divisor===void 0?void 0:o.divisor,drawType:o.drawType}}}}),e.bindBuffer(Z,null),r}function Vn(e,t){return t===Fn||t===Pn?1:t===In||t===Nn?2:t===Dn||t===Bn||t===Qt?4:0}const Ve=["position","positions","a_position"];function Xn(e,t){let r,n;for(n=0;n<Ve.length&&(r=Ve[n],!(r in t||(r=er.attribPrefix+r,r in t)));++n);n===Ve.length&&(r=Object.keys(t)[0]);const o=t[r];if(!o.buffer)return 1;e.bindBuffer(Z,o.buffer);const i=e.getBufferParameter(Z,Sn);e.bindBuffer(Z,null);const c=Vn(e,o.type),a=i/c,s=o.numComponents||o.size,f=a/s;if(f%1!==0)throw new Error(`numComponents ${s} not correct for length ${length}`);return f}function Wn(e,t,r){const n=kn(e,t),o=Object.assign({},r||{});o.attribs=Object.assign({},r?r.attribs:{},n);const i=t.indices;if(i){const c=nr(i,"indices");o.indices=tr(e,c,vn),o.numElements=c.length,o.elementType=mt(c)}else o.numElements||(o.numElements=Xn(e,o.attribs));return o}function le(e){return!!e.texStorage2D}const pe=function(){const e={},t={};function r(n){const o=n.constructor.name;if(!e[o]){for(const i in n)if(typeof n[i]=="number"){const c=t[n[i]];t[n[i]]=c?`${c} | ${i}`:i}e[o]=!0}}return function(o,i){return r(o),t[i]||(typeof i=="number"?`0x${i.toString(16)}`:i)}}(),X={textureColor:new Uint8Array([128,192,255,255]),textureOptions:{},crossOrigin:void 0},ne=Ae,or=function(){let e;return function(){return e=e||(typeof document<"u"&&document.createElement?document.createElement("canvas").getContext("2d"):null),e}}(),wt=6406,g=6407,A=6408,Ut=6409,Ct=6410,se=6402,gt=34041,Re=33071,Kn=9728,Yn=9729,$=3553,z=34067,k=32879,V=35866,Ne=34069,jn=34070,qn=34071,Zn=34072,Jn=34073,Qn=34074,Qe=10241,et=10240,ve=10242,Se=10243,Ot=32882,eo=33082,to=33083,ro=33084,no=33085,oo=34892,io=34893,Et=3317,ir=3314,ar=32878,sr=3316,cr=3315,fr=32877,ao=37443,so=37441,co=37440,fo=33321,uo=36756,lo=33325,mo=33326,xo=33330,Eo=33329,yo=33338,bo=33337,To=33340,ho=33339,_o=33323,Ao=36757,po=33327,Ro=33328,vo=33336,So=33335,Fo=33332,Po=33331,Io=33334,No=33333,Do=32849,Bo=35905,Lo=36194,wo=36758,Uo=35898,Co=35901,go=34843,Oo=34837,Mo=36221,Go=36239,zo=36215,$o=36233,Ho=36209,ko=36227,Vo=32856,Xo=35907,Wo=36759,Ko=32855,Yo=32854,jo=32857,qo=34842,Zo=34836,Jo=36220,Qo=36238,ei=36975,ti=36214,ri=36232,ni=36226,oi=36208,ii=33189,ai=33190,si=36012,ci=36013,fi=35056,H=5120,_=5121,xe=5122,Q=5123,Ee=5124,Y=5125,I=5126,Mt=32819,Gt=32820,zt=33635,U=5131,ce=36193,Xe=33640,ui=35899,li=35902,di=36269,mi=34042,ye=33319,ee=33320,be=6403,te=36244,re=36248,j=36249;let We;function De(e){if(!We){const t={};t[wt]={textureFormat:wt,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[1,2,2,4],type:[_,U,ce,I]},t[Ut]={textureFormat:Ut,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[1,2,2,4],type:[_,U,ce,I]},t[Ct]={textureFormat:Ct,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[2,4,4,8],type:[_,U,ce,I]},t[g]={textureFormat:g,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[3,6,6,12,2],type:[_,U,ce,I,zt]},t[A]={textureFormat:A,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[4,8,8,16,2,2],type:[_,U,ce,I,Mt,Gt]},t[se]={textureFormat:se,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[2,4],type:[Y,Q]},t[fo]={textureFormat:be,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[1],type:[_]},t[uo]={textureFormat:be,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[1],type:[H]},t[lo]={textureFormat:be,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[4,2],type:[I,U]},t[mo]={textureFormat:be,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[4],type:[I]},t[xo]={textureFormat:te,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[1],type:[_]},t[Eo]={textureFormat:te,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[1],type:[H]},t[Fo]={textureFormat:te,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[2],type:[Q]},t[Po]={textureFormat:te,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[2],type:[xe]},t[Io]={textureFormat:te,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[Y]},t[No]={textureFormat:te,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[Ee]},t[_o]={textureFormat:ye,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[2],type:[_]},t[Ao]={textureFormat:ye,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[2],type:[H]},t[po]={textureFormat:ye,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[8,4],type:[I,U]},t[Ro]={textureFormat:ye,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[8],type:[I]},t[vo]={textureFormat:ee,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[2],type:[_]},t[So]={textureFormat:ee,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[2],type:[H]},t[yo]={textureFormat:ee,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[Q]},t[bo]={textureFormat:ee,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[xe]},t[To]={textureFormat:ee,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[8],type:[Y]},t[ho]={textureFormat:ee,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[8],type:[Ee]},t[Do]={textureFormat:g,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[3],type:[_]},t[Bo]={textureFormat:g,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[3],type:[_]},t[Lo]={textureFormat:g,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[3,2],type:[_,zt]},t[wo]={textureFormat:g,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[3],type:[H]},t[Uo]={textureFormat:g,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[12,6,4],type:[I,U,ui]},t[Co]={textureFormat:g,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[12,6,4],type:[I,U,li]},t[go]={textureFormat:g,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[12,6],type:[I,U]},t[Oo]={textureFormat:g,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[12],type:[I]},t[Mo]={textureFormat:re,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[3],type:[_]},t[Go]={textureFormat:re,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[3],type:[H]},t[zo]={textureFormat:re,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[6],type:[Q]},t[$o]={textureFormat:re,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[6],type:[xe]},t[Ho]={textureFormat:re,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[12],type:[Y]},t[ko]={textureFormat:re,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[12],type:[Ee]},t[Vo]={textureFormat:A,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[4],type:[_]},t[Xo]={textureFormat:A,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[4],type:[_]},t[Wo]={textureFormat:A,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[4],type:[H]},t[Ko]={textureFormat:A,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[4,2,4],type:[_,Gt,Xe]},t[Yo]={textureFormat:A,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[4,2],type:[_,Mt]},t[jo]={textureFormat:A,colorRenderable:!0,textureFilterable:!0,bytesPerElement:[4],type:[Xe]},t[qo]={textureFormat:A,colorRenderable:!1,textureFilterable:!0,bytesPerElement:[16,8],type:[I,U]},t[Zo]={textureFormat:A,colorRenderable:!1,textureFilterable:!1,bytesPerElement:[16],type:[I]},t[Jo]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[_]},t[Qo]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[H]},t[ei]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[Xe]},t[ti]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[8],type:[Q]},t[ri]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[8],type:[xe]},t[ni]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[16],type:[Ee]},t[oi]={textureFormat:j,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[16],type:[Y]},t[ii]={textureFormat:se,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[2,4],type:[Q,Y]},t[ai]={textureFormat:se,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[Y]},t[si]={textureFormat:se,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[I]},t[fi]={textureFormat:gt,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[mi]},t[ci]={textureFormat:gt,colorRenderable:!0,textureFilterable:!1,bytesPerElement:[4],type:[di]},Object.keys(t).forEach(function(r){const n=t[r];n.bytesPerElementMap={},n.bytesPerElement.forEach(function(o,i){const c=n.type[i];n.bytesPerElementMap[c]=o})}),We=t}return We[e]}function xi(e,t){const r=De(e);if(!r)throw"unknown internal format";const n=r.bytesPerElementMap[t];if(n===void 0)throw"unknown internal format";return n}function ie(e){const t=De(e);if(!t)throw"unknown internal format";return{format:t.textureFormat,type:t.type[0]}}function $t(e){return(e&e-1)===0}function Ei(e,t,r,n){if(!le(e))return $t(t)&&$t(r);const o=De(n);if(!o)throw"unknown internal format";return o.colorRenderable&&o.textureFilterable}function yi(e){const t=De(e);if(!t)throw"unknown internal format";return t.textureFilterable}function ur(e,t,r){return ne(t)?mt(t):r||_}function Te(e,t,r,n,o){if(o%1!==0)throw"can't guess dimensions";if(!r&&!n){const i=Math.sqrt(o/(t===z?6:1));i%1===0?(r=i,n=i):(r=o,n=1)}else if(n){if(!r&&(r=o/n,r%1))throw"can't guess dimensions"}else if(n=o/r,n%1)throw"can't guess dimensions";return{width:r,height:n}}function oe(e,t){t.colorspaceConversion!==void 0&&e.pixelStorei(ao,t.colorspaceConversion),t.premultiplyAlpha!==void 0&&e.pixelStorei(so,t.premultiplyAlpha),t.flipY!==void 0&&e.pixelStorei(co,t.flipY)}function lr(e){e.pixelStorei(Et,4),le(e)&&(e.pixelStorei(ir,0),e.pixelStorei(ar,0),e.pixelStorei(sr,0),e.pixelStorei(cr,0),e.pixelStorei(fr,0))}function bi(e,t,r,n){n.minMag&&(r.call(e,t,Qe,n.minMag),r.call(e,t,et,n.minMag)),n.min&&r.call(e,t,Qe,n.min),n.mag&&r.call(e,t,et,n.mag),n.wrap&&(r.call(e,t,ve,n.wrap),r.call(e,t,Se,n.wrap),(t===k||Rn(e,t))&&r.call(e,t,Ot,n.wrap)),n.wrapR&&r.call(e,t,Ot,n.wrapR),n.wrapS&&r.call(e,t,ve,n.wrapS),n.wrapT&&r.call(e,t,Se,n.wrapT),n.minLod!==void 0&&r.call(e,t,eo,n.minLod),n.maxLod!==void 0&&r.call(e,t,to,n.maxLod),n.baseLevel!==void 0&&r.call(e,t,ro,n.baseLevel),n.maxLevel!==void 0&&r.call(e,t,no,n.maxLevel),n.compareFunc!==void 0&&r.call(e,t,io,n.compareFunc),n.compareMode!==void 0&&r.call(e,t,oo,n.compareMode)}function dr(e,t,r){const n=r.target||$;e.bindTexture(n,t),bi(e,n,e.texParameteri,r)}function Ti(e){return e=e||X.textureColor,ne(e)?e:new Uint8Array([e[0]*255,e[1]*255,e[2]*255,e[3]*255])}function tt(e,t,r,n,o,i){r=r||X.textureOptions,i=i||A;const c=r.target||$;if(n=n||r.width,o=o||r.height,e.bindTexture(c,t),Ei(e,n,o,i))e.generateMipmap(c);else{const a=yi(i)?Yn:Kn;e.texParameteri(c,Qe,a),e.texParameteri(c,et,a),e.texParameteri(c,ve,Re),e.texParameteri(c,Se,Re)}}function ue(e){return e.auto===!0||e.auto===void 0&&e.level===void 0}function rt(e,t){return t=t||{},t.cubeFaceOrder||[Ne,jn,qn,Zn,Jn,Qn]}function nt(e,t){const n=rt(e,t).map(function(o,i){return{face:o,ndx:i}});return n.sort(function(o,i){return o.face-i.face}),n}function mr(e,t,r,n){n=n||X.textureOptions;const o=n.target||$,i=n.level||0;let c=r.width,a=r.height;const s=n.internalFormat||n.format||A,f=ie(s),u=n.format||f.format,l=n.type||f.type;if(oe(e,n),e.bindTexture(o,t),o===z){const m=r.width,x=r.height;let d,y;if(m/6===x)d=x,y=[0,0,1,0,2,0,3,0,4,0,5,0];else if(x/6===m)d=m,y=[0,0,0,1,0,2,0,3,0,4,0,5];else if(m/3===x/2)d=m/3,y=[0,0,1,0,2,0,0,1,1,1,2,1];else if(m/2===x/3)d=m/2,y=[0,0,1,0,0,1,1,1,0,2,1,2];else throw"can't figure out cube map from element: "+(r.src?r.src:r.nodeName);const T=or();T?(T.canvas.width=d,T.canvas.height=d,c=d,a=d,nt(e,n).forEach(function(h){const F=y[h.ndx*2+0]*d,P=y[h.ndx*2+1]*d;T.drawImage(r,F,P,d,d,0,0,d,d),e.texImage2D(h.face,i,s,u,l,T.canvas)}),T.canvas.width=1,T.canvas.height=1):typeof createImageBitmap<"u"&&(c=d,a=d,nt(e,n).forEach(function(h){const F=y[h.ndx*2+0]*d,P=y[h.ndx*2+1]*d;e.texImage2D(h.face,i,s,d,d,0,u,l,null),createImageBitmap(r,F,P,d,d,{premultiplyAlpha:"none",colorSpaceConversion:"none"}).then(function(w){oe(e,n),e.bindTexture(o,t),e.texImage2D(h.face,i,s,u,l,w),ue(n)&&tt(e,t,n,c,a,s)})}))}else if(o===k||o===V){const m=Math.min(r.width,r.height),x=Math.max(r.width,r.height),d=x/m;if(d%1!==0)throw"can not compute 3D dimensions of element";const y=r.width===x?1:0,T=r.height===x?1:0;e.pixelStorei(Et,1),e.pixelStorei(ir,r.width),e.pixelStorei(ar,0),e.pixelStorei(fr,0),e.texImage3D(o,i,s,m,m,m,0,u,l,null);for(let h=0;h<d;++h){const F=h*m*y,P=h*m*T;e.pixelStorei(sr,F),e.pixelStorei(cr,P),e.texSubImage3D(o,i,0,0,h,m,m,1,u,l,r)}lr(e)}else e.texImage2D(o,i,s,u,l,r);ue(n)&&tt(e,t,n,c,a,s),dr(e,t,n)}function de(){}function hi(e){if(typeof document<"u"){const t=document.createElement("a");return t.href=e,t.hostname===location.hostname&&t.port===location.port&&t.protocol===location.protocol}else{const t=new URL(location.href).origin;return new URL(e,location.href).origin===t}}function _i(e,t){return t===void 0&&!hi(e)?"anonymous":t}function Ai(e,t,r){r=r||de;let n;if(t=t!==void 0?t:X.crossOrigin,t=_i(e,t),typeof Image<"u"){n=new Image,t!==void 0&&(n.crossOrigin=t);const o=function(){n.removeEventListener("error",i),n.removeEventListener("load",c),n=null},i=function(){const s="couldn't load image: "+e;qt(s),r(s,n),o()},c=function(){r(null,n),o()};return n.addEventListener("error",i),n.addEventListener("load",c),n.src=e,n}else if(typeof ImageBitmap<"u"){let o,i;const c=function(){r(o,i)},a={};t&&(a.mode="cors"),fetch(e,a).then(function(s){if(!s.ok)throw s;return s.blob()}).then(function(s){return createImageBitmap(s,{premultiplyAlpha:"none",colorSpaceConversion:"none"})}).then(function(s){i=s,setTimeout(c)}).catch(function(s){o=s,setTimeout(c)}),n=null}return n}function xr(e){return typeof ImageBitmap<"u"&&e instanceof ImageBitmap||typeof ImageData<"u"&&e instanceof ImageData||typeof HTMLElement<"u"&&e instanceof HTMLElement}function yt(e,t,r){return xr(e)?(setTimeout(function(){r(null,e)}),e):Ai(e,t,r)}function bt(e,t,r){r=r||X.textureOptions;const n=r.target||$;if(e.bindTexture(n,t),r.color===!1)return;const o=Ti(r.color);if(n===z)for(let i=0;i<6;++i)e.texImage2D(Ne+i,0,A,1,1,0,A,_,o);else n===k||n===V?e.texImage3D(n,0,A,1,1,1,0,A,_,o):e.texImage2D(n,0,A,1,1,0,A,_,o)}function pi(e,t,r,n){return n=n||de,r=r||X.textureOptions,bt(e,t,r),r=Object.assign({},r),yt(r.src,r.crossOrigin,function(i,c){i?n(i,t,c):(mr(e,t,c,r),n(null,t,c))})}function Ri(e,t,r,n){n=n||de;const o=r.src;if(o.length!==6)throw"there must be 6 urls for a cubemap";const i=r.level||0,c=r.internalFormat||r.format||A,a=ie(c),s=r.format||a.format,f=r.type||_,u=r.target||$;if(u!==z)throw"target must be TEXTURE_CUBE_MAP";bt(e,t,r),r=Object.assign({},r);let l=6;const m=[],x=rt(e,r);let d;function y(T){return function(h,F){--l,h?m.push(h):F.width!==F.height?m.push("cubemap face img is not a square: "+F.src):(oe(e,r),e.bindTexture(u,t),l===5?rt().forEach(function(P){e.texImage2D(P,i,c,s,f,F)}):e.texImage2D(T,i,c,s,f,F),ue(r)&&e.generateMipmap(u)),l===0&&n(m.length?m:void 0,t,d)}}d=o.map(function(T,h){return yt(T,r.crossOrigin,y(x[h]))})}function vi(e,t,r,n){n=n||de;const o=r.src,i=r.internalFormat||r.format||A,c=ie(i),a=r.format||c.format,s=r.type||_,f=r.target||V;if(f!==k&&f!==V)throw"target must be TEXTURE_3D or TEXTURE_2D_ARRAY";bt(e,t,r),r=Object.assign({},r);let u=o.length;const l=[];let m;const x=r.level||0;let d=r.width,y=r.height;const T=o.length;let h=!0;function F(P){return function(w,b){if(--u,w)l.push(w);else{if(oe(e,r),e.bindTexture(f,t),h){h=!1,d=r.width||b.width,y=r.height||b.height,e.texImage3D(f,x,i,d,y,T,0,a,s,null);for(let p=0;p<T;++p)e.texSubImage3D(f,x,0,0,p,d,y,1,a,s,b)}else{let p=b,R;(b.width!==d||b.height!==y)&&(R=or(),p=R.canvas,R.canvas.width=d,R.canvas.height=y,R.drawImage(b,0,0,d,y)),e.texSubImage3D(f,x,0,0,P,d,y,1,a,s,p),R&&p===R.canvas&&(R.canvas.width=0,R.canvas.height=0)}ue(r)&&e.generateMipmap(f)}u===0&&n(l.length?l:void 0,t,m)}}m=o.map(function(P,w){return yt(P,r.crossOrigin,F(w))})}function Si(e,t,r,n){n=n||X.textureOptions;const o=n.target||$;e.bindTexture(o,t);let i=n.width,c=n.height,a=n.depth;const s=n.level||0,f=n.internalFormat||n.format||A,u=ie(f),l=n.format||u.format,m=n.type||ur(e,r,u.type);if(ne(r))r instanceof Uint8ClampedArray&&(r=new Uint8Array(r.buffer));else{const T=jt(m);r=new T(r)}const x=xi(f,m),d=r.byteLength/x;if(d%1)throw"length wrong size for format: "+pe(e,l);let y;if(o===k||o===V)if(!i&&!c&&!a){const T=Math.cbrt(d);if(T%1!==0)throw"can't guess cube size of array of numElements: "+d;i=T,c=T,a=T}else i&&(!c||!a)?(y=Te(e,o,c,a,d/i),c=y.width,a=y.height):c&&(!i||!a)?(y=Te(e,o,i,a,d/c),i=y.width,a=y.height):(y=Te(e,o,i,c,d/a),i=y.width,c=y.height);else y=Te(e,o,i,c,d),i=y.width,c=y.height;if(lr(e),e.pixelStorei(Et,n.unpackAlignment||1),oe(e,n),o===z){const T=x/r.BYTES_PER_ELEMENT,h=d/6*T;nt(e,n).forEach(F=>{const P=h*F.ndx,w=r.subarray(P,P+h);e.texImage2D(F.face,s,f,i,c,0,l,m,w)})}else o===k||o===V?e.texImage3D(o,s,f,i,c,a,0,l,m,r):e.texImage2D(o,s,f,i,c,0,l,m,r);return{width:i,height:c,depth:a,type:m}}function Fi(e,t,r){const n=r.target||$;e.bindTexture(n,t);const o=r.level||0,i=r.internalFormat||r.format||A,c=ie(i),a=r.format||c.format,s=r.type||c.type;if(oe(e,r),n===z)for(let f=0;f<6;++f)e.texImage2D(Ne+f,o,i,r.width,r.height,0,a,s,null);else n===k||n===V?e.texImage3D(n,o,i,r.width,r.height,r.depth,0,a,s,null):e.texImage2D(n,o,i,r.width,r.height,0,a,s,null)}function Er(e,t,r){r=r||de,t=t||X.textureOptions;const n=e.createTexture(),o=t.target||$;let i=t.width||1,c=t.height||1;const a=t.internalFormat||A;e.bindTexture(o,n),o===z&&(e.texParameteri(o,ve,Re),e.texParameteri(o,Se,Re));let s=t.src;if(s)if(typeof s=="function"&&(s=s(e,t)),typeof s=="string")pi(e,n,t,r);else if(ne(s)||Array.isArray(s)&&(typeof s[0]=="number"||Array.isArray(s[0])||ne(s[0]))){const f=Si(e,n,s,t);i=f.width,c=f.height}else Array.isArray(s)&&(typeof s[0]=="string"||xr(s[0]))?o===z?Ri(e,n,t,r):vi(e,n,t,r):(mr(e,n,s,t),i=s.width,c=s.height);else Fi(e,n,t);return ue(t)&&tt(e,n,t,i,c,a),dr(e,n,t),n}function Pi(e,t,r,n,o,i){n=n||r.width,o=o||r.height,i=i||r.depth;const c=r.target||$;e.bindTexture(c,t);const a=r.level||0,s=r.internalFormat||r.format||A,f=ie(s),u=r.format||f.format;let l;const m=r.src;if(m&&(ne(m)||Array.isArray(m)&&typeof m[0]=="number")?l=r.type||ur(e,m,f.type):l=r.type||f.type,c===z)for(let x=0;x<6;++x)e.texImage2D(Ne+x,a,s,n,o,0,u,l,null);else c===k||c===V?e.texImage3D(c,a,s,n,o,i,0,u,l,null):e.texImage2D(c,a,s,n,o,0,u,l,null)}const Tt=qt;function yr(e){return typeof document<"u"&&document.getElementById?document.getElementById(e):null}const Fe=33984,Be=34962,Ii=34963,Ni=35713,Di=35714,Bi=35632,Li=35633,wi=35981,br=35718,Ui=35721,Ci=35971,gi=35382,Oi=35396,Mi=35398,Gi=35392,zi=35395,Le=5126,Tr=35664,hr=35665,_r=35666,ht=5124,Ar=35667,pr=35668,Rr=35669,vr=35670,Sr=35671,Fr=35672,Pr=35673,Ir=35674,Nr=35675,Dr=35676,$i=35678,Hi=35680,ki=35679,Vi=35682,Xi=35685,Wi=35686,Ki=35687,Yi=35688,ji=35689,qi=35690,Zi=36289,Ji=36292,Qi=36293,_t=5125,Br=36294,Lr=36295,wr=36296,ea=36298,ta=36299,ra=36300,na=36303,oa=36306,ia=36307,aa=36308,sa=36311,we=3553,Ue=34067,At=32879,Ce=35866,E={};function Ur(e,t){return E[t].bindPoint}function ca(e,t){return function(r){e.uniform1f(t,r)}}function fa(e,t){return function(r){e.uniform1fv(t,r)}}function ua(e,t){return function(r){e.uniform2fv(t,r)}}function la(e,t){return function(r){e.uniform3fv(t,r)}}function da(e,t){return function(r){e.uniform4fv(t,r)}}function Cr(e,t){return function(r){e.uniform1i(t,r)}}function gr(e,t){return function(r){e.uniform1iv(t,r)}}function Or(e,t){return function(r){e.uniform2iv(t,r)}}function Mr(e,t){return function(r){e.uniform3iv(t,r)}}function Gr(e,t){return function(r){e.uniform4iv(t,r)}}function ma(e,t){return function(r){e.uniform1ui(t,r)}}function xa(e,t){return function(r){e.uniform1uiv(t,r)}}function Ea(e,t){return function(r){e.uniform2uiv(t,r)}}function ya(e,t){return function(r){e.uniform3uiv(t,r)}}function ba(e,t){return function(r){e.uniform4uiv(t,r)}}function Ta(e,t){return function(r){e.uniformMatrix2fv(t,!1,r)}}function ha(e,t){return function(r){e.uniformMatrix3fv(t,!1,r)}}function _a(e,t){return function(r){e.uniformMatrix4fv(t,!1,r)}}function Aa(e,t){return function(r){e.uniformMatrix2x3fv(t,!1,r)}}function pa(e,t){return function(r){e.uniformMatrix3x2fv(t,!1,r)}}function Ra(e,t){return function(r){e.uniformMatrix2x4fv(t,!1,r)}}function va(e,t){return function(r){e.uniformMatrix4x2fv(t,!1,r)}}function Sa(e,t){return function(r){e.uniformMatrix3x4fv(t,!1,r)}}function Fa(e,t){return function(r){e.uniformMatrix4x3fv(t,!1,r)}}function N(e,t,r,n){const o=Ur(e,t);return le(e)?function(i){let c,a;!i||Ie(e,i)?(c=i,a=null):(c=i.texture,a=i.sampler),e.uniform1i(n,r),e.activeTexture(Fe+r),e.bindTexture(o,c),e.bindSampler(r,a)}:function(i){e.uniform1i(n,r),e.activeTexture(Fe+r),e.bindTexture(o,i)}}function D(e,t,r,n,o){const i=Ur(e,t),c=new Int32Array(o);for(let a=0;a<o;++a)c[a]=r+a;return le(e)?function(a){e.uniform1iv(n,c),a.forEach(function(s,f){e.activeTexture(Fe+c[f]);let u,l;!s||Ie(e,s)?(u=s,l=null):(u=s.texture,l=s.sampler),e.bindSampler(r,l),e.bindTexture(i,u)})}:function(a){e.uniform1iv(n,c),a.forEach(function(s,f){e.activeTexture(Fe+c[f]),e.bindTexture(i,s)})}}E[Le]={Type:Float32Array,size:4,setter:ca,arraySetter:fa};E[Tr]={Type:Float32Array,size:8,setter:ua,cols:2};E[hr]={Type:Float32Array,size:12,setter:la,cols:3};E[_r]={Type:Float32Array,size:16,setter:da,cols:4};E[ht]={Type:Int32Array,size:4,setter:Cr,arraySetter:gr};E[Ar]={Type:Int32Array,size:8,setter:Or,cols:2};E[pr]={Type:Int32Array,size:12,setter:Mr,cols:3};E[Rr]={Type:Int32Array,size:16,setter:Gr,cols:4};E[_t]={Type:Uint32Array,size:4,setter:ma,arraySetter:xa};E[Br]={Type:Uint32Array,size:8,setter:Ea,cols:2};E[Lr]={Type:Uint32Array,size:12,setter:ya,cols:3};E[wr]={Type:Uint32Array,size:16,setter:ba,cols:4};E[vr]={Type:Uint32Array,size:4,setter:Cr,arraySetter:gr};E[Sr]={Type:Uint32Array,size:8,setter:Or,cols:2};E[Fr]={Type:Uint32Array,size:12,setter:Mr,cols:3};E[Pr]={Type:Uint32Array,size:16,setter:Gr,cols:4};E[Ir]={Type:Float32Array,size:32,setter:Ta,rows:2,cols:2};E[Nr]={Type:Float32Array,size:48,setter:ha,rows:3,cols:3};E[Dr]={Type:Float32Array,size:64,setter:_a,rows:4,cols:4};E[Xi]={Type:Float32Array,size:32,setter:Aa,rows:2,cols:3};E[Wi]={Type:Float32Array,size:32,setter:Ra,rows:2,cols:4};E[Ki]={Type:Float32Array,size:48,setter:pa,rows:3,cols:2};E[Yi]={Type:Float32Array,size:48,setter:Sa,rows:3,cols:4};E[ji]={Type:Float32Array,size:64,setter:va,rows:4,cols:2};E[qi]={Type:Float32Array,size:64,setter:Fa,rows:4,cols:3};E[$i]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:we};E[Hi]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ue};E[ki]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:At};E[Vi]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:we};E[Zi]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ce};E[Ji]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ce};E[Qi]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ue};E[ea]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:we};E[ta]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:At};E[ra]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ue};E[na]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ce};E[oa]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:we};E[ia]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:At};E[aa]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ue};E[sa]={Type:null,size:0,setter:N,arraySetter:D,bindPoint:Ce};function ge(e,t){return function(r){if(r.value)switch(e.disableVertexAttribArray(t),r.value.length){case 4:e.vertexAttrib4fv(t,r.value);break;case 3:e.vertexAttrib3fv(t,r.value);break;case 2:e.vertexAttrib2fv(t,r.value);break;case 1:e.vertexAttrib1fv(t,r.value);break;default:throw new Error("the length of a float constant value must be between 1 and 4!")}else e.bindBuffer(Be,r.buffer),e.enableVertexAttribArray(t),e.vertexAttribPointer(t,r.numComponents||r.size,r.type||Le,r.normalize||!1,r.stride||0,r.offset||0),e.vertexAttribDivisor&&e.vertexAttribDivisor(t,r.divisor||0)}}function W(e,t){return function(r){if(r.value)if(e.disableVertexAttribArray(t),r.value.length===4)e.vertexAttrib4iv(t,r.value);else throw new Error("The length of an integer constant value must be 4!");else e.bindBuffer(Be,r.buffer),e.enableVertexAttribArray(t),e.vertexAttribIPointer(t,r.numComponents||r.size,r.type||ht,r.stride||0,r.offset||0),e.vertexAttribDivisor&&e.vertexAttribDivisor(t,r.divisor||0)}}function Oe(e,t){return function(r){if(r.value)if(e.disableVertexAttribArray(t),r.value.length===4)e.vertexAttrib4uiv(t,r.value);else throw new Error("The length of an unsigned integer constant value must be 4!");else e.bindBuffer(Be,r.buffer),e.enableVertexAttribArray(t),e.vertexAttribIPointer(t,r.numComponents||r.size,r.type||_t,r.stride||0,r.offset||0),e.vertexAttribDivisor&&e.vertexAttribDivisor(t,r.divisor||0)}}function pt(e,t,r){const n=r.size,o=r.count;return function(i){e.bindBuffer(Be,i.buffer);const c=i.size||i.numComponents||n,a=c/o,s=i.type||Le,u=E[s].size*c,l=i.normalize||!1,m=i.offset||0,x=u/o;for(let d=0;d<o;++d)e.enableVertexAttribArray(t+d),e.vertexAttribPointer(t+d,a,s,l,u,m+x*d),e.vertexAttribDivisor&&e.vertexAttribDivisor(t+d,i.divisor||0)}}const S={};S[Le]={size:4,setter:ge};S[Tr]={size:8,setter:ge};S[hr]={size:12,setter:ge};S[_r]={size:16,setter:ge};S[ht]={size:4,setter:W};S[Ar]={size:8,setter:W};S[pr]={size:12,setter:W};S[Rr]={size:16,setter:W};S[_t]={size:4,setter:Oe};S[Br]={size:8,setter:Oe};S[Lr]={size:12,setter:Oe};S[wr]={size:16,setter:Oe};S[vr]={size:4,setter:W};S[Sr]={size:8,setter:W};S[Fr]={size:12,setter:W};S[Pr]={size:16,setter:W};S[Ir]={size:4,setter:pt,count:2};S[Nr]={size:9,setter:pt,count:3};S[Dr]={size:16,setter:pt,count:4};const Pa=/ERROR:\s*\d+:(\d+)/gi;function Ia(e,t="",r=0){const n=[...t.matchAll(Pa)],o=new Map(n.map((i,c)=>{const a=parseInt(i[1]),s=n[c+1],f=s?s.index:t.length,u=t.substring(i.index,f);return[a-1,u]}));return e.split(`
`).map((i,c)=>{const a=o.get(c);return`${c+1+r}: ${i}${a?`

^^^ ${a}`:""}`}).join(`
`)}const Ht=/^[ \t]*\n/;function zr(e){let t=0;return Ht.test(e)&&(t=1,e=e.replace(Ht,"")),{lineOffset:t,shaderSource:e}}function Na(e,t){return e.errorCallback(t),e.callback&&setTimeout(()=>{e.callback(`${t}
${e.errors.join(`
`)}`)}),null}function Da(e,t,r,n){if(n=n||Tt,!e.getShaderParameter(r,Ni)){const i=e.getShaderInfoLog(r),{lineOffset:c,shaderSource:a}=zr(e.getShaderSource(r)),s=`${Ia(a,i,c)}
Error compiling ${pe(e,t)}: ${i}`;return n(s),s}return""}function Rt(e,t,r){let n,o,i;if(typeof t=="function"&&(r=t,t=void 0),typeof e=="function")r=e,e=void 0;else if(e&&!Array.isArray(e)){const f=e;r=f.errorCallback,e=f.attribLocations,n=f.transformFeedbackVaryings,o=f.transformFeedbackMode,i=f.callback}const c=r||Tt,a=[],s={errorCallback(f,...u){a.push(f),c(f,...u)},transformFeedbackVaryings:n,transformFeedbackMode:o,callback:i,errors:a};{let f={};Array.isArray(e)?e.forEach(function(u,l){f[u]=t?t[l]:l}):f=e||{},s.attribLocations=f}return s}const Ba=["VERTEX_SHADER","FRAGMENT_SHADER"];function La(e,t){if(t.indexOf("frag")>=0)return Bi;if(t.indexOf("vert")>=0)return Li}function wa(e,t,r){const n=e.getAttachedShaders(t);for(const o of n)r.has(o)&&e.deleteShader(o);e.deleteProgram(t)}const Ua=(e=0)=>new Promise(t=>setTimeout(t,e));function Ca(e,t,r){const n=e.createProgram(),{attribLocations:o,transformFeedbackVaryings:i,transformFeedbackMode:c}=Rt(r);for(let a=0;a<t.length;++a){let s=t[a];if(typeof s=="string"){const f=yr(s),u=f?f.text:s;let l=e[Ba[a]];f&&f.type&&(l=La(e,f.type)||l),s=e.createShader(l),e.shaderSource(s,zr(u).shaderSource),e.compileShader(s),e.attachShader(n,s)}}Object.entries(o).forEach(([a,s])=>e.bindAttribLocation(n,s,a));{let a=i;a&&(a.attribs&&(a=a.attribs),Array.isArray(a)||(a=Object.keys(a)),e.transformFeedbackVaryings(n,a,c||wi))}return e.linkProgram(n),n}function ga(e,t,r,n,o){const i=Rt(r,n,o),c=new Set(t),a=Ca(e,t,i);function s(f,u){const l=Ma(f,u,i.errorCallback);return l&&wa(f,u,c),l}if(i.callback){Oa(e,a).then(()=>{const f=s(e,a);i.callback(f,f?void 0:a)});return}return s(e,a)?void 0:a}async function Oa(e,t){const r=e.getExtension("KHR_parallel_shader_compile"),n=r?(i,c)=>i.getProgramParameter(c,r.COMPLETION_STATUS_KHR):()=>!0;let o=0;do await Ua(o),o=1e3/60;while(!n(e,t))}function Ma(e,t,r){if(r=r||Tt,!e.getProgramParameter(t,Di)){const o=e.getProgramInfoLog(t);r(`Error in program linking: ${o}`);const c=e.getAttachedShaders(t).map(a=>Da(e,e.getShaderParameter(a,e.SHADER_TYPE),a,r));return`${o}
${c.filter(a=>a).join(`
`)}`}}function Ga(e,t,r,n,o){return ga(e,t,r,n,o)}function $r(e){const t=e.name;return t.startsWith("gl_")||t.startsWith("webgl_")}const za=/(\.|\[|]|\w+)/g,$a=e=>e>="0"&&e<="9";function Ha(e,t,r,n){const o=e.split(za).filter(a=>a!=="");let i=0,c="";for(;;){const a=o[i++];c+=a;const s=$a(a[0]),f=s?parseInt(a):a;if(s&&(c+=o[i++]),i===o.length){r[f]=t;break}else{const l=o[i++],m=l==="[",x=r[f]||(m?[]:{});r[f]=x,r=x,n[c]=n[c]||function(d){return function(y){Hr(d,y)}}(x),c+=l}}}function ka(e,t){let r=0;function n(a,s,f){const u=s.name.endsWith("[0]"),l=s.type,m=E[l];if(!m)throw new Error(`unknown type: 0x${l.toString(16)}`);let x;if(m.bindPoint){const d=r;r+=s.size,u?x=m.arraySetter(e,l,d,f,s.size):x=m.setter(e,l,d,f,s.size)}else m.arraySetter&&u?x=m.arraySetter(e,f):x=m.setter(e,f);return x.location=f,x}const o={},i={},c=e.getProgramParameter(t,br);for(let a=0;a<c;++a){const s=e.getActiveUniform(t,a);if($r(s))continue;let f=s.name;f.endsWith("[0]")&&(f=f.substr(0,f.length-3));const u=e.getUniformLocation(t,s.name);if(u){const l=n(t,s,u);o[f]=l,Ha(f,l,i,o)}}return o}function Va(e,t){const r={},n=e.getProgramParameter(t,Ci);for(let o=0;o<n;++o){const i=e.getTransformFeedbackVarying(t,o);r[i.name]={index:o,type:i.type,size:i.size}}return r}function Xa(e,t){const r=e.getProgramParameter(t,br),n=[],o=[];for(let a=0;a<r;++a){o.push(a),n.push({});const s=e.getActiveUniform(t,a);n[a].name=s.name}[["UNIFORM_TYPE","type"],["UNIFORM_SIZE","size"],["UNIFORM_BLOCK_INDEX","blockNdx"],["UNIFORM_OFFSET","offset"]].forEach(function(a){const s=a[0],f=a[1];e.getActiveUniforms(t,o,e[s]).forEach(function(u,l){n[l][f]=u})});const i={},c=e.getProgramParameter(t,gi);for(let a=0;a<c;++a){const s=e.getActiveUniformBlockName(t,a),f={index:e.getUniformBlockIndex(t,s),usedByVertexShader:e.getActiveUniformBlockParameter(t,a,Oi),usedByFragmentShader:e.getActiveUniformBlockParameter(t,a,Mi),size:e.getActiveUniformBlockParameter(t,a,Gi),uniformIndices:e.getActiveUniformBlockParameter(t,a,zi)};f.used=f.usedByVertexShader||f.usedByFragmentShader,i[s]=f}return{blockSpecs:i,uniformData:n}}function Hr(e,t){for(const r in t){const n=e[r];typeof n=="function"?n(t[r]):Hr(e[r],t[r])}}function _e(e,...t){const r=e.uniformSetters||e,n=t.length;for(let o=0;o<n;++o){const i=t[o];if(Array.isArray(i)){const c=i.length;for(let a=0;a<c;++a)_e(r,i[a])}else for(const c in i){const a=r[c];a&&a(i[c])}}}function Wa(e,t){const r={},n=e.getProgramParameter(t,Ui);for(let o=0;o<n;++o){const i=e.getActiveAttrib(t,o);if($r(i))continue;const c=e.getAttribLocation(t,i.name),a=S[i.type],s=a.setter(e,c,a);s.location=c,r[i.name]=s}return r}function Ka(e,t){for(const r in t){const n=e[r];n&&n(t[r])}}function Ke(e,t,r){r.vertexArrayObject?e.bindVertexArray(r.vertexArrayObject):(Ka(t.attribSetters||t,r.attribs),r.indices&&e.bindBuffer(Ii,r.indices))}function kt(e,t){const r=ka(e,t),n=Wa(e,t),o={program:t,uniformSetters:r,attribSetters:n};return le(e)&&(o.uniformBlockSpec=Xa(e,t),o.transformFeedbackInfo=Va(e,t)),o}const Ya=/\s|{|}|;/;function Ye(e,t,r,n,o){const i=Rt(r,n,o),c=[];if(t=t.map(function(f){if(!Ya.test(f)){const u=yr(f);if(u)f=u.text;else{const l=`no element with id: ${f}`;i.errorCallback(l),c.push(l)}}return f}),c.length)return Na(i,"");const a=i.callback;a&&(i.callback=(f,u)=>{a(f,f?void 0:kt(e,u))});const s=Ga(e,t,i);return s?kt(e,s):null}const ja=4,Vt=5123;function je(e,t,r,n,o,i){r=r===void 0?ja:r;const c=t.indices,a=t.elementType,s=n===void 0?t.numElements:n;o=o===void 0?0:o,a||c?i!==void 0?e.drawElementsInstanced(r,s,a===void 0?Vt:t.elementType,o,i):e.drawElements(r,s,a===void 0?Vt:t.elementType,o):i!==void 0?e.drawArraysInstanced(r,o,s,i):e.drawArrays(r,o,s)}const kr=36160,q=36161,qa=3553,Za=5121,Ja=6402,Qa=6408,es=33190,ts=36012,rs=35056,ns=36013,os=32854,is=32855,as=36194,Vr=33189,Xr=6401,Wr=36168,vt=34041,ot=36064,Me=36096,Kr=36128,St=33306,it=33071,at=9729,Yr=[{format:Qa,type:Za,min:at,wrap:it},{format:vt}],C={};C[vt]=St;C[Xr]=Kr;C[Wr]=Kr;C[Ja]=Me;C[Vr]=Me;C[es]=Me;C[ts]=Me;C[rs]=St;C[ns]=St;function ss(e,t){return C[e]||C[t]}const K={};K[os]=!0;K[is]=!0;K[as]=!0;K[vt]=!0;K[Vr]=!0;K[Xr]=!0;K[Wr]=!0;function cs(e){return K[e]}const fs=32;function us(e){return e>=ot&&e<ot+fs}function qe(e,t,r,n){const o=kr,i=e.createFramebuffer();e.bindFramebuffer(o,i),r=r||e.drawingBufferWidth,n=n||e.drawingBufferHeight,t=t||Yr;const c=[],a={framebuffer:i,attachments:[],width:r,height:n};return t.forEach(function(s,f){let u=s.attachment;const l=s.samples,m=s.format;let x=s.attachmentPoint||ss(m,s.internalFormat);if(x||(x=ot+f),us(x)&&c.push(x),!u)if(l!==void 0||cs(m))u=e.createRenderbuffer(),e.bindRenderbuffer(q,u),l>1?e.renderbufferStorageMultisample(q,l,m,r,n):e.renderbufferStorage(q,m,r,n);else{const d=Object.assign({},s);d.width=r,d.height=n,d.auto===void 0&&(d.auto=!1,d.min=d.min||d.minMag||at,d.mag=d.mag||d.minMag||at,d.wrapS=d.wrapS||d.wrap||it,d.wrapT=d.wrapT||d.wrap||it),u=Er(e,d)}if(Zt(e,u))e.framebufferRenderbuffer(o,x,q,u);else if(Ie(e,u))s.layer!==void 0?e.framebufferTextureLayer(o,x,u,s.level||0,s.layer):e.framebufferTexture2D(o,x,s.target||qa,u,s.level||0);else throw new Error("unknown attachment type");a.attachments.push(u)}),e.drawBuffers&&e.drawBuffers(c),a}function ls(e,t,r,n,o){n=n||e.drawingBufferWidth,o=o||e.drawingBufferHeight,t.width=n,t.height=o,r=r||Yr,r.forEach(function(i,c){const a=t.attachments[c],s=i.format,f=i.samples;if(f!==void 0||Zt(e,a))e.bindRenderbuffer(q,a),f>1?e.renderbufferStorageMultisample(q,f,s,n,o):e.renderbufferStorage(q,s,n,o);else if(Ie(e,a))Pi(e,a,i,n,o);else throw new Error("unknown attachment type")})}function Ze(e,t,r){r=r||kr,t?(e.bindFramebuffer(r,t.framebuffer),e.viewport(0,0,t.width,t.height)):(e.bindFramebuffer(r,null),e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight))}const ds=/^(.*?)_/;function ms(e,t){pe(e,0);const r=e.getExtension(t);if(r){const n={},o=ds.exec(t)[1],i="_"+o;for(const c in r){const a=r[c],s=typeof a=="function",f=s?o:i;let u=c;c.endsWith(f)&&(u=c.substring(0,c.length-f.length)),e[u]!==void 0?!s&&e[u]!==a&&An(u,e[u],a,c):s?e[u]=function(l){return function(){return l.apply(r,arguments)}}(a):(e[u]=a,n[u]=a)}n.constructor={name:r.constructor.name},pe(n,0)}return r}const Xt=["ANGLE_instanced_arrays","EXT_blend_minmax","EXT_color_buffer_float","EXT_color_buffer_half_float","EXT_disjoint_timer_query","EXT_disjoint_timer_query_webgl2","EXT_frag_depth","EXT_sRGB","EXT_shader_texture_lod","EXT_texture_filter_anisotropic","OES_element_index_uint","OES_standard_derivatives","OES_texture_float","OES_texture_float_linear","OES_texture_half_float","OES_texture_half_float_linear","OES_vertex_array_object","WEBGL_color_buffer_float","WEBGL_compressed_texture_atc","WEBGL_compressed_texture_etc1","WEBGL_compressed_texture_pvrtc","WEBGL_compressed_texture_s3tc","WEBGL_compressed_texture_s3tc_srgb","WEBGL_depth_texture","WEBGL_draw_buffers"];function xs(e){for(let t=0;t<Xt.length;++t)ms(e,Xt[t])}function Es(e,t){const r=["webgl2","webgl","experimental-webgl"];let n=null;for(let o=0;o<r.length;++o)if(n=e.getContext(r[o],t),n){xs(n);break}return n}function ys(e,t){return Es(e,t)}function bs(e,t){t=t||1,t=Math.max(0,t);const r=e.clientWidth*t|0,n=e.clientHeight*t|0;return e.width!==r||e.height!==n?(e.width=r,e.height=n,!0):!1}const Ts=60,Je=1e3/Ts,hs=1,_s=.7,As=.75,ps=1e3,he={context:{depth:!1,antialias:!1},texture:{src:"/hex.jpg",level:!1,wrap:void 0,minMag:void 0}};class Rs{constructor(){this.canvas=document.querySelector("#canvas"),this.log=document.querySelector("#log"),this.cover=document.querySelector(".cover"),this.lastFrameTime=0,this.fps=null,this.fpsStart=null,this.fpsFrames=0,this.render=this.render.bind(this),this.run=this.run.bind(this)}initialize(){try{this.initializeWebGL(),this.animateCover(),this.updateDebugInfo(),document.addEventListener("visibilitychange",()=>{this.fpsStart=null}),this.run(),this.detectGPU()}catch(t){throw console.error("Initialization failed:",t),t}}async detectGPU(){try{this.gpu=await ln(),this.updateDebugInfo()}catch(t){console.warn("GPU detection failed:",t)}}get pixelRatio(){var t;return((t=this.gpu)==null?void 0:t.tier)>1?an:1}get renderScale(){const{type:t,tier:r}=this.gpu??{};return(t==="BENCHMARK"||t==="BLOCKLISTED")&&r<=1?As:1}initializeWebGL(){this.gl=ys(this.canvas,he.context),he.texture.minMag=this.gl.LINEAR,he.texture.wrap=this.gl.REPEAT,this.texture=Er(this.gl,he.texture),this.attachments=[{minMag:this.gl.LINEAR}],this.framebuffers={fb0:qe(this.gl,this.attachments),fb1:qe(this.gl,this.attachments),fb2:qe(this.gl,this.attachments)},this.programs={main:Ye(this.gl,[$e,rn]),blend:Ye(this.gl,[$e,nn]),draw:Ye(this.gl,[$e,on])},this.positionBuffer=Wn(this.gl,{position:{data:[-1,-1,-1,3,3,-1],numComponents:2}})}animateCover(){this.cover.classList.add("is-fading")}run(t=0){requestAnimationFrame(this.run),t-this.lastFrameTime>=Je-hs&&(this.lastFrameTime=Math.max(this.lastFrameTime+Je,t-Je),this.render(t/1e3),this.measureFps(t))}measureFps(t){if(this.fpsStart===null){this.fpsStart=t,this.fpsFrames=0;return}this.fpsFrames++;const r=t-this.fpsStart;r>=ps&&(this.fps=Math.round(this.fpsFrames*1e3/r),this.fpsStart=t,this.fpsFrames=0,this.updateDebugInfo())}render(t){const{canvasSize:r,renderSize:n}=this.resize();this.setupGLState(),this.renderNewFrame(t,n),this.blendFrames(t,n),this.renderFinalFrame(t,r),this.swapFramebuffers()}setupGLState(){const{gl:t}=this;t.disable(t.CULL_FACE),t.disable(t.DEPTH_TEST),t.clearColor(0,0,0,1),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT)}renderNewFrame(t,r){const{gl:n,programs:o,positionBuffer:i,texture:c}=this;n.useProgram(o.main.program),Ke(n,o.main,i),_e(o.main,{uTime:t,uPatternTexture:c,uResolution:r}),Ze(n,this.framebuffers.fb0),je(n,i)}blendFrames(t,r){const{gl:n,programs:o,positionBuffer:i,framebuffers:c}=this;n.useProgram(o.blend.program),Ke(n,o.blend,i),_e(o.blend,{uTime:t,uResolution:r,uPersistence:_s,newTexture:c.fb0.attachments[0],oldTexture:c.fb1.attachments[0]}),Ze(n,c.fb2),je(n,i)}renderFinalFrame(t,r){const{gl:n,programs:o,positionBuffer:i,framebuffers:c}=this;n.useProgram(o.draw.program),Ke(n,o.draw,i),_e(o.draw,{uTime:t,uResolution:r,uTexture:c.fb2.attachments[0]}),Ze(n,null),je(n,i)}swapFramebuffers(){const t=this.framebuffers.fb1;this.framebuffers.fb1=this.framebuffers.fb2,this.framebuffers.fb2=t}resize(){bs(this.canvas,this.pixelRatio);const{width:t,height:r}=this.canvas,n=Math.max(1,Math.floor(t*this.renderScale)),o=Math.max(1,Math.floor(r*this.renderScale)),{fb0:i}=this.framebuffers;return(i.width!==n||i.height!==o)&&this.resizeFramebuffers(n,o),{canvasSize:[t,r],renderSize:[n,o]}}resizeFramebuffers(t,r){const{gl:n,framebuffers:o,attachments:i}=this;Object.values(o).forEach(c=>{ls(n,c,i,t,r)})}updateDebugInfo(){var t;this.log.innerHTML=`
      ${((t=this.gpu)==null?void 0:t.gpu)||"n/d"}<br/>
      fps: ${this.fps??"n/d"}
    `}}const vs=new Rs;vs.initialize();
