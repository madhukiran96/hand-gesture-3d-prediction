import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { GLTFExporter } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/exporters/GLTFExporter.js";

const validColor=c=>/^#[0-9a-f]{6}$/i.test(c||"")?c:"#b9a17a";
export class Scene3D {
  constructor(container){
    this.container=container;this.scene=new THREE.Scene();this.scene.background=new THREE.Color("#171a17");
    this.camera=new THREE.PerspectiveCamera(45,1,.1,1000);this.camera.position.set(7,6,9);
    this.renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;container.appendChild(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.target.set(0,1,0);
    this.root=new THREE.Group();this.scene.add(this.root);this.autoRotate=true;
    this.scene.add(new THREE.HemisphereLight(0xded9c9,0x34352e,2.0));
    const key=new THREE.DirectionalLight(0xffe1b2,3.1);key.position.set(5,9,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);this.scene.add(key);
    const fill=new THREE.DirectionalLight(0x9eabb8,1.2);fill.position.set(-6,4,-5);this.scene.add(fill);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:"#20221e",roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.03;floor.receiveShadow=true;this.scene.add(floor);
    const grid=new THREE.GridHelper(20,40,"#555044","#34362f");grid.position.y=-.015;this.scene.add(grid);
    this.resize();window.addEventListener("resize",()=>this.resize());this.animate();
  }
  resize(){const w=this.container.clientWidth||600,h=this.container.clientHeight||400;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);}
  animate(){requestAnimationFrame(()=>this.animate());if(this.autoRotate)this.root.rotation.y+=.0025;this.controls.update();this.renderer.render(this.scene,this.camera);}
  reset(){this.camera.position.set(7,6,9);this.controls.target.set(0,1,0);this.controls.update();this.root.rotation.set(0,0,0);}
  clear(){while(this.root.children.length){const o=this.root.children.pop();o.traverse?.(n=>{n.geometry?.dispose();if(n.material){if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material.dispose();}});}}
  material(color){return new THREE.MeshStandardMaterial({color:validColor(color),roughness:.55,metalness:.12});}
  addPrimitive(c){
    const type=(c.type||"box").toLowerCase(),s=Array.isArray(c.scale)?c.scale:[1,1,1],p=Array.isArray(c.position)?c.position:[0,0,0],r=Array.isArray(c.rotation)?c.rotation:[0,0,0];
    let geo;
    switch(type){
      case "sphere":geo=new THREE.SphereGeometry(.5,24,16);break;
      case "cylinder":geo=new THREE.CylinderGeometry(.5,.5,1,24);break;
      case "cone":geo=new THREE.ConeGeometry(.5,1,4);break;
      case "torus":geo=new THREE.TorusGeometry(.5,.12,12,32);break;
      default:geo=new THREE.BoxGeometry(1,1,1);
    }
    const mesh=new THREE.Mesh(geo,this.material(c.color));mesh.name=c.name||type;mesh.position.set(...p.map(Number));mesh.scale.set(...s.map(v=>Math.max(.03,Number(v)||1)));mesh.rotation.set(...r.map(Number));mesh.castShadow=true;mesh.receiveShadow=true;this.root.add(mesh);
  }
  build(spec){
    this.clear();(spec.components||[]).slice(0,40).forEach(c=>this.addPrimitive(c));
    if(!this.root.children.length)this.addPrimitive({type:"box",name:"Object",scale:[1,1,1],color:spec.primary_color});
    const box=new THREE.Box3().setFromObject(this.root),center=box.getCenter(new THREE.Vector3());this.root.position.sub(center);this.root.position.y-=box.min.y;
    const size=box.getSize(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z)||1;
    if(max>8)this.root.scale.setScalar(8/max);
    this.reset();
  }
  async exportGLB(){const exporter=new GLTFExporter();return await exporter.parseAsync(this.root,{binary:true,onlyVisible:true});}
}
