import { DrawingBoard } from "./drawing.js";
import { HandController } from "./gestures.js";
import { Scene3D } from "./three-scene.js";

const $=id=>document.getElementById(id);
const board=new DrawingBoard($("drawingCanvas"));
const scene=new Scene3D($("threeRoot"));
let hand=null,lastSpec=null,toastTimer=null;
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),3000);}
function modal(open){$("apiModal").classList.toggle("open",open);}
$("apiOpen").onclick=()=>modal(true);$("apiClose").onclick=()=>modal(false);
async function api(path,body){const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await res.json().catch(()=>({error:"Unexpected server response"}));if(!res.ok)throw new Error(data.error||`Request failed (${res.status})`);return data;}
$("saveApi").onclick=async()=>{const key=$("apiKey").value.trim();if(!key){$("apiMessage").textContent="Enter your API key.";return;}$("saveApi").disabled=true;$("apiMessage").textContent="Connecting…";try{await api("/configure",{api_key:key});$("apiMessage").textContent="Gemini connected successfully.";toast("Gemini API connected");setTimeout(()=>modal(false),700);}catch(e){$("apiMessage").textContent=e.message;}finally{$("saveApi").disabled=false;}};
$("startCamera").onclick=async()=>{
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("Camera access requires localhost or HTTPS and a supported browser.");
    $("startCamera").disabled=true;$("startCamera").textContent="Starting camera…";
    hand=new HandController($("webcam"),$("handOverlay"),board,$("gestureStatus"),$("landmarkCount"),$("fingerCursor"));
    await hand.start();$("cameraPlaceholder").style.display="none";toast("Hand tracking is active");
  }catch(e){toast("Camera error: "+e.message);$("gestureStatus").textContent=e.message;$("startCamera").disabled=false;$("startCamera").textContent="Try again";}
};
$("undoBtn").onclick=()=>board.undo();$("redoBtn").onclick=()=>board.redo();$("clearBtn").onclick=()=>board.clear();
$("brushSize").oninput=e=>{board.size=Number(e.target.value);$("brushValue").textContent=e.target.value;};
document.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{board.color=b.dataset.color;document.querySelectorAll("[data-color]").forEach(x=>x.classList.remove("active"));b.classList.add("active");});
$("autoRotate").onclick=()=>{scene.autoRotate=!scene.autoRotate;$("autoRotate").classList.toggle("active",scene.autoRotate);};
$("resetView").onclick=()=>scene.reset();
$("resetAllBtn").onclick=()=>{board.clearAll();scene.clear();lastSpec=null;$("objectName").textContent="Awaiting your sketch";$("objectDescription").textContent="Your drawing analysis will appear here.";$("confidenceValue").textContent="—";$("componentCount").textContent="0 PARTS";$("componentList").innerHTML='<span class="empty-components">No geometry generated yet.</span>';$("viewerEmpty").style.display="flex";$("downloadBtn").disabled=true;toast("Workspace reset");};
$("analyzeBtn").onclick=async()=>{
  const png=board.toPNG();
  // Avoid submitting a blank canvas.
  const probe=document.createElement("canvas");probe.width=32;probe.height=18;const pctx=probe.getContext("2d");pctx.drawImage($("drawingCanvas"),0,0,32,18);const pixels=pctx.getImageData(0,0,32,18).data;let variance=0;for(let i=0;i<pixels.length;i+=4)variance+=Math.abs(pixels[i]-19)+Math.abs(pixels[i+1]-21)+Math.abs(pixels[i+2]-18);
  if(variance<500){toast("Draw an object before analyzing.");return;}
  $("analyzeBtn").disabled=true;$("analyzeBtn").textContent="Analyzing…";$("gestureStatus").textContent="Sending sketch to Gemini…";
  try{
    const spec=await api("/analyze",{image:png});
    const validated=await api("/generate-3d",spec);lastSpec=validated.model;scene.build(lastSpec);
    $("viewerEmpty").style.display="none";$("objectName").textContent=lastSpec.object_name||"Generated object";$("objectDescription").textContent=lastSpec.description||"Procedural 3D approximation";$("confidenceValue").textContent=Math.round((lastSpec.confidence||0)*100)+"%";
    const comps=lastSpec.components||[];$("componentCount").textContent=comps.length+" PARTS";
    $("componentList").innerHTML=comps.map(c=>`<span class="component-chip">${escapeHTML(c.name||c.type||"Part")}</span>`).join("");
    $("downloadBtn").disabled=false;$("gestureStatus").textContent="3D model generated successfully";toast("Your 3D object is ready");
  }catch(e){toast(e.message);$("gestureStatus").textContent="Analysis failed";}
  finally{$("analyzeBtn").disabled=false;$("analyzeBtn").innerHTML='Analyze &amp; build <span>↗</span>';}
};
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("downloadBtn").onclick=async()=>{
  if(!lastSpec)return;
  try{const glb=await scene.exportGLB();const blob=new Blob([glb],{type:"model/gltf-binary"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="gesture-3d-model.glb";a.click();URL.revokeObjectURL(url);toast("GLB export started");}
  catch(e){toast("GLB export failed: "+e.message);}
};
fetch("/health").then(r=>r.json()).then(s=>{if(!s.gemini_configured)modal(true);}).catch(()=>{});
