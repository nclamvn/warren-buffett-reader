import {nodes} from "./decision-data.js";

export function createScene(T, {viewport, buttons, edges, getState, select, fallBack}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setClearColor(0,0);
  viewport.append(renderer.domElement);
  renderer.domElement.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    stopAnimation();
    renderer.domElement.remove();
    fallBack();
  });

  const scene=new T.Scene();
  const items=new T.Group();
  scene.add(items);
  const camera=new T.PerspectiveCamera(40,1,1,1800);
  scene.add(new T.AmbientLight(0xffffff,.95));
  const keyLight=new T.DirectionalLight(0xffffff,2.4);
  keyLight.position.set(-200,170,250);
  scene.add(keyLight);
  const rim=new T.DirectionalLight(0xe5e5e5,2.1);
  rim.position.set(90,40,-200);
  scene.add(rim);

  const transmission=document.createElement("canvas");
  transmission.width=transmission.height=128;
  const context=transmission.getContext("2d");
  const glow=context.createRadialGradient(64,64,0,64,64,64);
  glow.addColorStop(0,"rgba(255,255,255,.9)");
  glow.addColorStop(.24,"rgba(255,255,255,.35)");
  glow.addColorStop(.56,"rgba(255,255,255,.11)");
  glow.addColorStop(1,"rgba(255,255,255,0)");
  context.fillStyle=glow;
  context.fillRect(0,0,128,128);
  const glowMap=new T.CanvasTexture(transmission);
  const flashMaterial=new T.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false});
  const focusFlash=new T.Sprite(flashMaterial);
  focusFlash.visible=false;
  scene.add(focusFlash);

  const points={};
  let spatialEdges=[];
  let plinth;
  let width=0,height=0,narrow=false,distance=1;
  let yaw=0,pitch=0,cameraShift=0,frame,gesture;
  const pointer=new T.Vector2();
  const ray=new T.Raycaster();
  const projectionPoint=new T.Vector3();

  function stopAnimation() {
    cancelAnimationFrame(frame);
    focusFlash.visible=false;
  }

  function size(newWidth,newHeight,newNarrow) {
    if(width===newWidth && height===newHeight && narrow===newNarrow) return;
    stopAnimation();
    items.traverse(object=>{
      object.geometry?.dispose();
      object.material?.dispose();
    });
    items.clear();
    width=newWidth;
    height=newHeight;
    narrow=newNarrow;
    distance=height/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);

    const rails=[];
    const depth=height*.88;
    for(let index=0;index<=12;index++) {
      const x=(index/12-.5)*width*1.25;
      rails.push(x,-height*.40,-depth,x,-height*.40,depth*.39);
    }
    for(let index=0;index<=10;index++) {
      const z=depth*(index/10*1.39-1);
      rails.push(-width*.625,-height*.40,z,width*.625,-height*.40,z);
    }
    const ground=new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(rails,3));
    plinth=new T.LineSegments(ground,new T.LineBasicMaterial({transparent:true,opacity:.22}));
    items.add(plinth);

    for(const button of buttons) {
      const id=button.dataset.n;
      const [x,y,z]=nodes[id][narrow?"narrow":"wide"];
      const point=new T.Vector3((x-.5)*width,(.5-y)*height+8,z*height*.25);
      const shell=id==="moat"||id==="risk" ? new T.OctahedronGeometry(11,0)
        : id==="fund"||id==="wait" ? new T.BoxGeometry(13,13,13)
        : new T.IcosahedronGeometry(8,2);
      const nucleus=new T.Mesh(shell,new T.MeshPhongMaterial({shininess:54,flatShading:true}));
      nucleus.position.copy(point);
      nucleus.rotation.set(.34,.29,.43);
      nucleus.userData.node=id;
      const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false}));
      halo.position.copy(point);
      const ring=new T.Mesh(new T.TorusGeometry(18,.45,5,60),new T.MeshBasicMaterial({transparent:true}));
      ring.rotation.set(.47,.42,0);
      ring.position.copy(point);
      items.add(halo,nucleus,ring);
      points[id]={point,button,halo,nucleus,ring};
    }

    spatialEdges=edges.map(({from,to,role})=>{
      const a=points[from].point,b=points[to].point;
      const curve=new T.CubicBezierCurve3(
        a,new T.Vector3(T.MathUtils.lerp(a.x,b.x,.50),a.y,a.z+9),
        new T.Vector3(T.MathUtils.lerp(a.x,b.x,.48),b.y,b.z-9),b
      );
      const isRevision=role==="revision";
      let conduit;
      if(isRevision) {
        conduit=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(42)),
          new T.LineDashedMaterial({dashSize:3,gapSize:5,transparent:true}));
        conduit.computeLineDistances();
      } else {
        conduit=new T.Mesh(new T.TubeGeometry(curve,36,.65,5,false),
          new T.MeshBasicMaterial({transparent:true}));
      }
      items.add(conduit);
      return {from,to,curve,conduit,isRevision};
    });
  }

  function drawScene() {
    const {active, light, selected} = getState();
    if (!active || !width) return;
    const bright=light?0x242424:0xffffff;
    plinth.material.color.set(light?0x8b8b8b:0x868686);
    plinth.material.opacity=light?.28:.22;
    camera.position.set(Math.sin(yaw)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*distance);
    camera.lookAt(cameraShift,0,0);
    camera.updateMatrixWorld();

    const labels = Object.entries(points).map(([id, point]) => [id, point, point.button.getBoundingClientRect()]);
    for(const [id,{point,button,halo,nucleus,ring},label] of labels) {
      const current=id===selected;
      nucleus.material.color.set(light?0x777777:current?0xeaeaea:0x929292);
      nucleus.material.emissive.set(bright);
      nucleus.material.emissiveIntensity=current?.20:.015;
      halo.material.color.set(light?0x777777:0xffffff);
      halo.material.opacity=current?(light?.24:.72):(light?.10:.20);
      halo.scale.setScalar(current?96:52);
      ring.visible=current||button.dataset.leading==="true";
      ring.material.color.set(bright);
      ring.material.opacity=current?.86:.46;
      projectionPoint.copy(point).project(camera);
      const sx=(projectionPoint.x+1)*width/2;
      const sy=(1-projectionPoint.y)*height/2+28;
      button.style.left=T.MathUtils.clamp(sx,label.width/2+4,width-label.width/2-4)+"px";
      button.style.top=T.MathUtils.clamp(sy,label.height/2+4,height-label.height/2-4)+"px";
    }
    for(const {from,to,conduit,isRevision} of spatialEdges) {
      const active=from===selected||to===selected;
      conduit.material.color.set(active?bright:light?0x555555:0xaaaab0);
      conduit.material.opacity=active?.77:isRevision?.42:.30;
    }
    flashMaterial.color.set(bright);
    renderer.render(scene,camera);
  }

  function focus(id) {
    if(reduce.matches || !points[id]) return;
    stopAnimation();
    const path=spatialEdges.find(edge=>edge.to===id && !edge.isRevision)
      || spatialEdges.find(edge=>edge.from===id);
    const start=performance.now();
    const from=[yaw,pitch,cameraShift];
    const point=points[id].point;
    const to=[point.x/width*-.27,point.y/height*.12,point.x*.045];
    function tick(now) {
      if (!getState().active) return;
      const t=T.MathUtils.clamp((now-start)/740,0,1);
      const ease=1-(1-t)**3;
      [yaw,pitch,cameraShift]=from.map((value,index)=>T.MathUtils.lerp(value,to[index],ease));
      focusFlash.visible=!!path && t<1;
      if(path) {
        path.curve.getPoint(t,focusFlash.position);
        focusFlash.scale.setScalar(24);
        flashMaterial.opacity=Math.sin(Math.PI*t)*.95;
      }
      drawScene();
      if(t<1) frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  viewport.addEventListener("pointerdown",event=>{
    if(!event.isPrimary || event.button!==0) return;
    stopAnimation();
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,yaw,pitch};
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener("pointermove",event=>{
    if(gesture?.id!==event.pointerId) return;
    yaw=T.MathUtils.clamp(gesture.yaw+(event.clientX-gesture.x)*.0016,-.26,.26);
    pitch=T.MathUtils.clamp(gesture.pitch+(event.clientY-gesture.y)*.0016,-.14,.14);
    drawScene();
  });
  function finish(event) {
    if(gesture?.id!==event.pointerId) return;
    const tapped=event.type==="pointerup" && Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<5;
    gesture=null;
    if(!tapped) return;
    const box=viewport.getBoundingClientRect();
    pointer.set((event.clientX-box.left)/width*2-1,1-(event.clientY-box.top)/height*2);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(Object.values(points).map(point=>point.nucleus))[0];
    if(hit) select(hit.object.userData.node);
  }
  viewport.addEventListener("pointerup",finish);
  viewport.addEventListener("pointercancel",finish);
  viewport.addEventListener("lostpointercapture",finish);
  return {size,draw:drawScene,focus};
}
