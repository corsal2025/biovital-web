const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
test('unconfigured contact does not collect or transmit personal information',()=>{
 const section=html.match(/<section id="contacto"[\s\S]*?<\/section>/)[0];
 assert.match(section,/Canal de orientación en preparación/);
 assert.doesNotMatch(section,/<form|<input|<textarea|wa\.me\/|mailto:/);
 assert.doesNotMatch(html,/emailjs|TU_PUBLIC_KEY|plazo de respuesta|Recibimos tu solicitud/);
 assert.match(html,/href="privacidad\.html"/);
 assert.match(html,/href="terminos\.html"/);
});
function carousel(reduceMotion=false){
 const source=html.match(/\/\* Photo carousel \*\/([\s\S]*?)\/\* End photo carousel \*\//);
 assert.ok(source,'Carousel has isolated controller');
 const listeners={}; const controls={}; const dots=[]; let activeTimer=false;
 function element(){return {textContent:'',style:{},attributes:{},setAttribute(k,v){this.attributes[k]=v;},addEventListener(k,fn){this.listeners??={};this.listeners[k]=fn;}};}
 ['.prev','.next','.carousel-pause'].forEach(k=>controls[k]=element());
 controls['.carousel-dots']={children:dots,appendChild:d=>dots.push(d)};
 controls['.carousel-track']={...element(),children:[element(),element()]};
 const root={querySelector:s=>controls[s],addEventListener:(k,fn)=>listeners[k]=fn};
 runInNewContext(source[1],{reduceMotion,document:{querySelector:()=>root,createElement:element},setInterval:()=>{activeTimer=true;return 1},clearInterval:()=>{activeTimer=false;}});
 return {controls,listeners,playing:()=>activeTimer};
}
test('carousel exposes a persistent pause and resumes only explicitly',()=>{
 const c=carousel(); assert.equal(c.playing(),true);
 c.controls['.carousel-pause'].listeners.click(); assert.equal(c.playing(),false);
 assert.equal(c.controls['.carousel-pause'].textContent,'Reproducir fotos');
 c.listeners.mouseleave?.(); assert.equal(c.playing(),false);
 c.controls['.carousel-pause'].listeners.click(); assert.equal(c.playing(),true);
 c.controls['.next'].listeners.click(); assert.equal(c.playing(),false);
 c.listeners.mouseleave?.(); assert.equal(c.playing(),false);
});
test('reduced motion starts carousel paused',()=>{assert.equal(carousel(true).playing(),false);});

const source=html.match(/\/\* Tagline word reveal \*\/([\s\S]*?)\/\* Mobile navigation \*\//);
test('animated tagline preserves readable word boundaries',()=>{
 assert.ok(source);
 const element=()=>({children:[],textContent:'',classList:{add(){}},appendChild(c){this.children.push(c)},setAttribute(){}});
 const tagline=element(); tagline.getAttribute=()=> 'La salud digna|para todas las personas.';
 runInNewContext(source[1],{document:{getElementById:()=>tagline,createElement:element},reduceMotion:true,canObserve:false});
 const text=tagline.children.map(line=>line.children.map(word=>word.textContent).join('')).join('');
 assert.equal(text.trim(),'La salud digna para todas las personas.');
});
