import { HandLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
export class HandController {
  constructor(video, overlay, board, status, count, cursor) {
    Object.assign(this,{video,overlay,board,status,count,cursor});this.ctx=overlay.getContext("2d");this.running=false;this.lastVideoTime=-1;this.lastPoint=null;this.wasDrawing=false;this.landmarker=null;this.stream=null;
  }
  async start(){
    this.stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:"user"},audio:false});
    this.video.srcObject=this.stream;await this.video.play();
    const vision=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    this.landmarker=await HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",delegate:"GPU"},runningMode:"VIDEO",numHands:1});
    this.overlay.width=this.video.videoWidth;this.overlay.height=this.video.videoHeight;this.running=true;this.loop();
  }
  fingerUp(lm,tip,pip){return lm[tip].y < lm[pip].y - 0.015;}
  loop(){
    if(!this.running)return;
    if(this.video.currentTime!==this.lastVideoTime && this.landmarker){
      this.lastVideoTime=this.video.currentTime;
      const result=this.landmarker.detectForVideo(this.video,performance.now());
      this.ctx.clearRect(0,0,this.overlay.width,this.overlay.height);
      if(result.landmarks?.length){
        const lm=result.landmarks[0];this.count.textContent="21 / 21 LANDMARKS";
        this.drawLandmarks(lm);
        // Index extended, middle not extended. Ring/pinky are intentionally ignored.
        const indexUp=this.fingerUp(lm,8,6), middleUp=this.fingerUp(lm,12,10);
        const draw=indexUp&&!middleUp;
        const x=(1-lm[8].x)*this.board.canvas.width, y=lm[8].y*this.board.canvas.height;
        this.cursor.style.display="block";
        const stage=this.video.getBoundingClientRect(), p=this.overlay.getBoundingClientRect();
        // Cursor is placed over camera preview using normalized landmark coordinates.
        this.cursor.style.left=((1-lm[8].x)*100)+"%";this.cursor.style.top=(lm[8].y*100)+"%";
        this.cursor.style.background=draw?"#d9bd8b33":"transparent";
        if(draw){
          if(!this.wasDrawing)this.board.start(x,y);
          else if(this.lastPoint){const dx=x-this.lastPoint.x,dy=y-this.lastPoint.y;const dist=Math.hypot(dx,dy);const steps=Math.max(1,Math.ceil(dist/8));for(let i=1;i<=steps;i++)this.board.move(this.lastPoint.x+dx*i/steps,this.lastPoint.y+dy*i/steps);}
          this.lastPoint={x,y};this.status.textContent="Index finger drawing";this.status.previousElementSibling?.classList.add("on");
        }else{
          if(this.wasDrawing)this.board.stop();this.lastPoint=null;
          this.status.textContent=middleUp?"Drawing paused · two fingers raised":"Hand detected · raise index finger only";
          this.status.previousElementSibling?.classList.remove("on");
        }
        this.wasDrawing=draw;
      }else{
        this.count.textContent="0 / 21 LANDMARKS";this.cursor.style.display="none";
        if(this.wasDrawing)this.board.stop();this.wasDrawing=false;this.lastPoint=null;
        this.status.textContent="No hand detected";
        this.status.previousElementSibling?.classList.remove("on");
      }
    }
    requestAnimationFrame(()=>this.loop());
  }
  drawLandmarks(lm){
    const w=this.overlay.width,h=this.overlay.height;this.ctx.fillStyle="#d9bd8b";this.ctx.strokeStyle="#c9a87599";this.ctx.lineWidth=2;
    const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
    links.forEach(([a,b])=>{this.ctx.beginPath();this.ctx.moveTo((1-lm[a].x)*w,lm[a].y*h);this.ctx.lineTo((1-lm[b].x)*w,lm[b].y*h);this.ctx.stroke();});
    lm.forEach(p=>{this.ctx.beginPath();this.ctx.arc((1-p.x)*w,p.y*h,3,0,Math.PI*2);this.ctx.fill();});
  }
  stop(){this.running=false;this.board.stop();this.stream?.getTracks().forEach(t=>t.stop());this.cursor.style.display="none";}
}
