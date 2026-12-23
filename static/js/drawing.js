export class DrawingBoard {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext("2d");
    this.color = "#d9bd8b"; this.size = 6; this.isDrawing = false;
    this.history = []; this.redoStack = []; this.last = null;
    this.ctx.lineCap = "round"; this.ctx.lineJoin = "round";
    this.clear(false); this.bindMouse();
  }
  snapshot() { this.history.push(this.canvas.toDataURL("image/png")); if(this.history.length>30)this.history.shift(); this.redoStack=[]; }
  clear(save=true) { if(save)this.snapshot(); this.ctx.fillStyle="#131512";this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height); }
  pointFromEvent(e) { const r=this.canvas.getBoundingClientRect(); return {x:(e.clientX-r.left)*this.canvas.width/r.width,y:(e.clientY-r.top)*this.canvas.height/r.height}; }
  start(x,y) { this.snapshot();this.isDrawing=true;this.last={x,y}; }
  move(x,y) { if(!this.isDrawing)return;this.ctx.strokeStyle=this.color;this.ctx.lineWidth=this.size;this.ctx.beginPath();this.ctx.moveTo(this.last.x,this.last.y);this.ctx.lineTo(x,y);this.ctx.stroke();this.last={x,y}; }
  stop(){this.isDrawing=false;this.last=null;}
  bindMouse(){this.canvas.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen"||e.pointerType==="touch"){this.canvas.setPointerCapture(e.pointerId);const p=this.pointFromEvent(e);this.start(p.x,p.y);}});this.canvas.addEventListener("pointermove",e=>{if(this.isDrawing){const p=this.pointFromEvent(e);this.move(p.x,p.y);}});["pointerup","pointercancel","pointerleave"].forEach(t=>this.canvas.addEventListener(t,()=>this.stop()));}
  undo(){if(!this.history.length)return;this.redoStack.push(this.canvas.toDataURL());this.restore(this.history.pop());}
  redo(){if(!this.redoStack.length)return;this.history.push(this.canvas.toDataURL());this.restore(this.redoStack.pop());}
  restore(url){const img=new Image();img.onload=()=>{this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);this.ctx.drawImage(img,0,0);};img.src=url;}
  toPNG(){return this.canvas.toDataURL("image/png");}
  clearAll(){this.history=[];this.redoStack=[];this.clear(false);}
}
