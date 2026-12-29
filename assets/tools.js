(() => {
"use strict";
const $ = id => document.getElementById(id);
const fmt = n => new Intl.NumberFormat("en-US", {maximumFractionDigits: 2}).format(n);

function line(parent, text, strong=false) {
  const p=document.createElement("p");
  if(strong){const b=document.createElement("strong");b.textContent=text;p.appendChild(b);}
  else p.textContent=text;
  parent.appendChild(p);
  return p;
}
function values(form, ids) {
  const out={};
  for(const id of ids){
    const el=$(id);
    if(el.value.trim()==="" && !el.required){out[id]=null;continue;}
    const n=Number(el.value);
    if(el.value.trim()==="" || !Number.isFinite(n) || (el.min!=="" && n<Number(el.min)) || (el.max!=="" && n>Number(el.max)) || (el.step==="1" && !Number.isInteger(n))){
      throw new Error("Check "+document.querySelector('label[for="'+id+'"]').textContent.toLowerCase()+".");
    }
    out[id]=n;
  }
  return out;
}
function bind(form,result,calculate,initial=true){
  const f=$(form), r=$(result);
  function update(){
    r.replaceChildren();
    try{calculate(r);}catch(e){line(r,e.message);}
  }
  f.addEventListener("submit",e=>{e.preventDefault();update();});
  f.addEventListener("input",update);
  f.addEventListener("change",update);
  if(initial)update();
}
function credits(seconds){
  if(seconds<60)return 1;
  return Math.floor((seconds+1e-8)/60);
}

if($("opus-form")){
 bind("opus-form","opus-result",r=>{
  const v=values($("opus-form"),["o-count","o-min","o-sec","o-selected","o-xposts"]);
  const full=v["o-min"]*60+v["o-sec"];
  if(full<=0)throw new Error("Enter a recording length greater than zero.");
  let duration=full;
  if(v["o-selected"]!==null){
   duration=v["o-selected"]*60;
   if(duration<=0)throw new Error("Selected minutes must be greater than zero, or leave that field blank.");
   if(duration>full)throw new Error("Selected minutes cannot be longer than the full recording.");
  }
  const per=credits(duration), processing=per*v["o-count"], extra=v["o-xposts"]*3, total=processing+extra;
  line(r,"Estimated monthly usage: "+fmt(total)+" credits",true);
  line(r,fmt(v["o-count"])+" recordings × "+fmt(per)+" credits = "+fmt(processing)+" processing credits. X posts add "+fmt(extra)+" credits.");
  const plans=[["Free",60],["Starter",150],["Pro",300]];
  const fit=plans.find(p=>total<=p[1]);
  if(fit)line(r,"Smallest listed monthly allowance that covers this usage: "+fit[0]+" ("+fit[1]+" credits). Remaining allowance: "+fmt(fit[1]-total)+" credits.");
  else line(r,"This is "+fmt(total-300)+" credits above one monthly Pro pack's 300 credits. Consider processing shorter sections, additional credits, or another plan.");
  const saved=(credits(full)-per)*v["o-count"];
  if(saved>0)line(r,"Processing the selected portion saves an estimated "+fmt(saved)+" credits per month.");
  if(fit && fit[0]==="Free")line(r,"Free-plan clips have a watermark and cannot be edited. Choose a paid plan if you need watermark-free or edited exports.");
 });
}

if($("podcast-form")){
 bind("podcast-form","podcast-result",r=>{
  const v=values($("podcast-form"),["p-count","p-min","p-extra","p-other","p-people","p-buffer"]);
  const hours=(v["p-count"]*(v["p-min"]+v["p-extra"])+v["p-other"])/60;
  const planned=hours*(1+v["p-buffer"]/100);
  line(r,"Estimated recording time: "+fmt(hours)+" hours per month",true);
  line(r,"With a "+fmt(v["p-buffer"])+"% buffer: "+fmt(planned)+" hours per month. Base estimate over 12 similar months: "+fmt(hours*12)+" hours.");
  line(r,"Estimated participant-hours from your episodes: "+fmt(v["p-count"]*(v["p-min"]+v["p-extra"])*v["p-people"]/60)+". Riverside does not multiply its allowance usage by participant count.");
  if($("p-tracks").value==="no"){
   line(r,"If finished exports are enough, you may not need to use Riverside's separate-track download allowance. Riverside lists unlimited recording and unlimited exports of finished recordings and clips.");
  }else if(planned<=15){
   line(r,"Your buffered estimate fits within the 15 monthly separate-track hours listed on Riverside's Pro plan card.");
  }else if(planned<=20){
   line(r,"Your buffered estimate exceeds Pro's listed 15 hours and fits within the 20 monthly separate-track hours listed on Riverside's Grow plan card.");
  }else{
   line(r,"Your buffered estimate exceeds the 20 monthly separate-track hours listed on Riverside's Grow plan card. Check higher plans or edit within one tool.");
  }
  line(r,"Confirm current allowances with Riverside; some sections of its pricing page show different limits.");
 });
}

if($("clean-form")){
 const input=$("c-input"), output=$("c-output");
 const NL=String.fromCharCode(10);
 const words=t=>(t.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)||[]).length;

 const clean=()=>{
  let t=input.value.replace(/\r\n?/g,NL).replace(/^\uFEFF/,"");
  if($("c-subs").checked){
   const blocks=t.split(/\n[ \t]*\n/);
   const cleaned=[];
   for(const block of blocks){
    let lines=block.split(NL);
    if(/^WEBVTT(?:\s|$)/.test(lines[0]||"")){
      // A WebVTT header may be followed by metadata; discard that header block.
      continue;
    }
    if(/^(NOTE(?:\s|$)|STYLE$|REGION$)/.test(lines[0]||"") && /-->/.test(t))continue;
    const timing=lines.findIndex(l=>/^\s*(?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}\s*-->\s*(?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}/.test(l));
    if(timing>=0){
      lines=lines.slice(timing+1).map(l=>l.replace(/<\/?(?:i|b|u|c(?:\.[\w-]+)?|v(?:\s+[^>]*)?|font(?:\s+[^>]*)?)>/gi,"").replace(/<\d{2}:\d{2}(?::\d{2})?[.,]\d{3}>/g,""));
    }
    cleaned.push(lines.join(NL));
   }
   t=cleaned.join(NL+NL);
   if(!$("c-join").checked)t=t.replace(/\n{2,}/g,NL);
  }
  let lines=t.split(NL).map(l=>{
   if($("c-time").checked)l=l.replace(/^\s*[\[(]?(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?[\])]?\s*(?:[-–|]\s*)?/,"");
   if($("c-speaker").checked){
     l=l.replace(/^\s*(?:Host|Guest|Speaker(?:\s*\d+)?|Interviewer|Interviewee|Narrator|Moderator)\s*:\s*/i,"");
     l=l.replace(/^\s*\[(?:Host|Guest|Speaker(?:\s*\d+)?|Interviewer|Interviewee|Narrator|Moderator)\]\s*:?\s*/i,"");
   }
   if($("c-filler").checked){
     l=l.replace(/\b(?:um+|uh+|erm|uhm)\b[,]?\s*/gi,"");
   }
   return l.replace(/[ \t]+/g," ").trim();
  });
  t=lines.join(NL).replace(/\n{3,}/g,NL+NL).trim();
  if($("c-join").checked){
   if($("c-subs").checked && /-->/.test(input.value)){
     t=lines.filter(Boolean).join(" ");
   }else{
     t=t.split(/\n\s*\n/).map(p=>p.split(NL).filter(Boolean).join(" ")).join(NL+NL);
   }
  }
  t=t.replace(/[ \t]{2,}/g," ").replace(/[ \t]+([,.!?;:])/g,"$1").trim();
  output.value=t;
  $("c-count").textContent=fmt(words(input.value))+" words before cleanup (including subtitle numbers) · "+fmt(words(t))+" words after cleanup.";
  const h=$("c-highlight");h.replaceChildren();
  // Render a bounded preview to keep large files responsive.
  const preview=t.slice(0,20000);
  const re=/\b(?:um+|uh+|erm|uhm|like|you know|sort of|I mean)\b/gi;
  let last=0,m;
  while((m=re.exec(preview))!==null){
   h.appendChild(document.createTextNode(preview.slice(last,m.index)));
   const mark=document.createElement("mark");mark.textContent=m[0];h.appendChild(mark);
   last=re.lastIndex;
  }
  h.appendChild(document.createTextNode(preview.slice(last)));
  if(t.length>20000)h.appendChild(document.createTextNode(" … Preview shortened; the full text is available above."));
  if(!t.length)h.textContent="Cleaned text will appear here.";
 };
 $("clean-form").addEventListener("submit",e=>{e.preventDefault();clean();});
 input.addEventListener("input",clean);
 $("clean-form").addEventListener("change",e=>{if(e.target.type==="checkbox")clean();});
 $("c-file").addEventListener("change",async e=>{
   const file=e.target.files[0];if(!file)return;
   if(file.size>2*1024*1024){$("c-status").textContent="This file is larger than 2 MB. Choose a smaller file.";e.target.value="";return;}
   try{input.value=await file.text();clean();$("c-status").textContent="Loaded "+file.name+".";}
   catch(err){$("c-status").textContent="Could not read this file.";}
 });
 $("c-example").addEventListener("click",()=>{
   input.value=["1","00:00:01,000 --> 00:00:03,000","Host: Um, here is the easiest way","","2","00:00:03,000 --> 00:00:06,000","to edit your video, you know."].join(NL);
   $("c-status").textContent="";clean();
 });
 $("c-clear").addEventListener("click",()=>{input.value="";$("c-file").value="";$("c-status").textContent="";clean();input.focus();});
 $("c-copy").addEventListener("click",async()=>{
   if(!output.value){$("c-status").textContent="There is no cleaned text to copy.";return;}
   try{await navigator.clipboard.writeText(output.value);$("c-status").textContent="Copied cleaned text.";}
   catch(e){output.focus();output.select();$("c-status").textContent="Text selected. Use your device's copy command.";}
 });
 $("c-download").addEventListener("click",()=>{
   if(!output.value){$("c-status").textContent="There is no cleaned text to download.";return;}
   const url=URL.createObjectURL(new Blob([output.value],{type:"text/plain;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="cleaned-transcript.txt";document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 clean();
}

if($("finder-form")){
 const update=()=>{
  const job=$("f-job").value,current=$("f-current").value,r=$("finder-result");
  r.replaceChildren();
  if(!job){line(r,"Select your main task to see a suggestion.");return;}
  const options={
   record:["riverside","Riverside is a starting point for recording remote guests on separate tracks. If you already use Zoom successfully, you can also edit those recordings afterward."],
   clips:["opusclip","OpusClip is a starting point for turning existing long videos into captioned short clips."],
   edit:["descript","Descript is a starting point for editing an existing recording by deleting words in its transcript. Riverside also offers text-based editing."],
   captions:["veed","VEED is a browser editor for adding and correcting captions. Check whether the free export meets your needs before subscribing."]
  };
  let [tool,reason]=options[job];
  const existing={
   riverside:["record","clips","edit","captions"],
   descript:["clips","edit","captions"],
   opusclip:["clips","captions"],
   veed:["captions","clips"]
  };
  if(current!=="none" && existing[current].includes(job)){
   tool=current;
   const name={riverside:"Riverside",descript:"Descript",opusclip:"OpusClip",veed:"VEED"}[current];
   reason="Start with "+name+", which you already subscribe to. It offers tools for this task, so test your existing workflow before paying for another subscription.";
  }
  line(r,reason,true);
  const template=document.querySelector('#finder-templates [data-tool="'+tool+'"]');
  if(template)r.appendChild(template.firstElementChild.cloneNode(true));
 };
 $("finder-form").addEventListener("submit",e=>{e.preventDefault();update();});
 $("finder-form").addEventListener("change",update);
 update();
}
if($("opus-form")||$("podcast-form")||$("clean-form")||$("finder-form")){}
})();
