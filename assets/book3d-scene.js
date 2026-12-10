import * as T from './vendor/three-r180/three.module.min.js';
import {buildLetterScene} from './book3d-letter-visuals.js?v=scroll-scenes-1';

const PALETTE = {silver:0xe6e3db, pewter:0x9f9c92, basalt:0x5b5952, brass:0xc7a776, ash:0x282725, dark:0x101010};
const clamp = T.MathUtils.clamp;
const blend = T.MathUtils.lerp;
const point = (x,y,z) => new T.Vector3(x,y,z);

function mesh(group, geometry, surface, x=0, y=0, z=0) {
  const object = new T.Mesh(geometry,surface);
  object.position.set(x,y,z);
  group.add(object);
  return object;
}

function physical(color, settings={}) {
  return new T.MeshStandardMaterial({color,roughness:.64,...settings});
}

function tube(group, nodes, radius, surface) {
  const route = new T.CatmullRomCurve3(nodes.map(p => point(...p)));
  mesh(group,new T.TubeGeometry(route,42,radius,10,false),surface);
  return route;
}

function caption(group, name, x, y, z) {
  const card = document.createElement('canvas');
  card.width=420;card.height=80;
  const ctx=card.getContext('2d');
  ctx.font='500 38px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#f2f0e9';ctx.fillText(name,210,40,400);
  const map=new T.CanvasTexture(card);
  map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,transparent:true}));
  sprite.scale.set(2.1,.4,1);
  sprite.position.set(x,y,z);
  group.add(sprite);
  return sprite;
}

function disposeGroup(group) {
  const resources = new Set();
  group.traverse(child => {
    if (child.geometry) resources.add(child.geometry);
    if (child.material?.map) resources.add(child.material.map);
    if (child.material) resources.add(child.material);
  });
  resources.forEach(resource => resource.dispose());
  group.clear();
}

function earnings(group) {
  const glass=physical(PALETTE.pewter,{opacity:.24,transparent:true,depthWrite:false,side:T.DoubleSide});
  const kept=physical(PALETTE.brass,{emissive:0x574423,emissiveIntensity:.43});
  const spent=physical(PALETTE.silver);
  const common=physical(PALETTE.basalt,{metalness:.4});
  const input=tube(group,[[-2.45,1.5,-.53],[-1.5,1.29,-.53],[-.48,1.12,-.50],[.04,.95,-.41]],.115,common);
  const out=tube(group,[[.04,.95,-.41],[.7,.82,-.41],[1.55,.66,-.41],[1.78,.58,-.34]],.10,kept);
  const upkeep=tube(group,[[.04,.95,-.41],[-.10,.9,.03],[-.52,.75,.60],[-1.03,.52,1.1]],.085,spent);
  mesh(group,new T.TorusGeometry(.46,.035,9,44),spent,-2.48,1.5,-.53).rotation.y=Math.PI/2;
  mesh(group,new T.SphereGeometry(.22,24,14),common,.04,.95,-.41);
  const bowlGeometry=new T.LatheGeometry([[.06,0],[.48,0],[.55,.13],[.62,.78],[.64,.81]].map(v=>new T.Vector2(...v)),42);
  mesh(group,bowlGeometry,glass,1.79,.02,-.36);
  mesh(group,bowlGeometry,glass,-1.05,.02,1.1);
  const fillShape=new T.CylinderGeometry(.49,.43,1,42);
  const cash=mesh(group,fillShape,kept,1.79,0,-.36);
  const capex=mesh(group,fillShape,spent,-1.05,0,1.1);
  caption(group,'Lợi nhuận + phi tiền mặt',-1.61,2.14,-.7);
  caption(group,'Vốn duy trì',-1.13,.34,1.94);
  caption(group,'Phần còn lại',1.93,.36,.53);
  const marker = new T.SphereGeometry(.053,12,10);
  const routes=[{curve:input,nodes:[],mat:spent},{curve:out,nodes:[],mat:kept},{curve:upkeep,nodes:[],mat:spent}];
  for (const lane of routes) for(let i=0;i<6;i++) lane.nodes.push(mesh(group,marker,lane.mat));
  return (t,current,previous) => {
    const amount=blend(previous.cost,current.cost,t);
    for(const [object,v] of [[cash,120-amount],[capex,amount]]) {
      const height=v/120*.71;
      object.scale.y=height;
      object.position.y=.04+height/2;
    }
    for(const [row,lane] of routes.entries()) {
      const count=row===0?6:Math.max(1,Math.round((row===1?120-amount:amount)/20));
      for(const [i,marker] of lane.nodes.entries()) {
        marker.visible=t<1 && i<count;
        if (marker.visible) lane.curve.getPoint((t*1.6+i/count)%1,marker.position);
      }
    }
  };
}

function moat(group) {
  const stone=physical(PALETTE.pewter);
  const cap=physical(PALETTE.silver);
  const brass=physical(PALETTE.brass,{metalness:.4});
  const base=physical(PALETTE.ash);
  mesh(group,new T.CylinderGeometry(1.18,1.25,.19,56),base,0,.02,0);
  const channel=mesh(group,new T.RingGeometry(1.25,1.94,72),physical(0x585653,{roughness:.43,metalness:.58}),0,.01,0);
  channel.rotation.x=-Math.PI/2;
  mesh(group,new T.CylinderGeometry(.37,.58,.97,8),stone,0,.61,0);
  mesh(group,new T.ConeGeometry(.48,.57,8),brass,0,1.38,0);
  tube(group,[[-.31,.18,2.18],[-.29,.24,1.62],[-.2,.29,1.06],[0,.25,.68]],.11,cap);
  tube(group,[[.31,.18,2.18],[.29,.24,1.62],[.2,.29,1.06],[0,.25,.68]],.11,cap);
  const walls=[];
  for(let ring=0;ring<2;ring++) for(let i=0;i<14;i++) {
    if(i===0 || i===13) continue;
    const angle=i*Math.PI/7+ring*.06;
    const x=Math.sin(angle)*1.35,z=Math.cos(angle)*1.35;
    const y=.24+.36*ring;
    const block=mesh(group,new T.CylinderGeometry(.20,.24,.31,5),ring?cap:stone,x,y,z);
    const scatter=1.3+(i%4)*.22+ring*.37;
    walls.push({block,x,y,z,angle,lostX:Math.sin(angle+.18)*scatter,lostZ:Math.cos(angle+.18)*scatter});
  }
  caption(group,'Lợi thế cạnh tranh',0,2.04,0);
  return (t,current,previous) => {
    const loss=blend(previous.intact?0:1,current.intact?0:1,t);
    for(const {block,x,y,z,angle,lostX,lostZ} of walls) {
      const lift=Math.sin(Math.PI*loss)*(.2+(z+1.35)*.10);
      block.position.set(blend(x,lostX,loss),blend(y,.11,loss)+lift,blend(z,lostZ,loss));
      block.rotation.set(loss*.84,angle,loss*1.04*Math.cos(angle*2));
    }
    channel.material.opacity=1;
  };
}

function assets(group) {
  const bronze=physical(PALETTE.brass,{metalness:.52,roughness:.28});
  const field=physical(PALETTE.basalt);
  const cropM=physical(PALETTE.silver);
  const silver=physical(PALETTE.pewter,{metalness:.26});
  mesh(group,new T.CylinderGeometry(1.0,1.05,.10,44),field,-1.45,.07,0);
  const cube=mesh(group,new T.BoxGeometry(.98,.98,.98),bronze,-1.45,.62,0);
  cube.rotation.y=.24;
  cube.add(new T.LineSegments(new T.EdgesGeometry(cube.geometry),new T.LineBasicMaterial({color:0xdbbd83,transparent:true,opacity:.78})));
  mesh(group,new T.CylinderGeometry(1.27,1.3,.14,52),field,1.33,.07,0);
  const plants=[];
  const leaf=new T.ConeGeometry(.055,.39,5);
  for(let row=0;row<5;row++) {
    const z=-.46+row*.24;
    tube(group,[[.52,.16,z],[.94,.19,z+.06],[1.41,.19,z+.055],[1.93,.16,z]],.035,bronze);
    for(let col=0;col<7;col++) plants.push(mesh(group,leaf,cropM,.58+col*.18,.32,z+.065));
  }
  for(let i=0;i<3;i++) {
    mesh(group,new T.CylinderGeometry(.09,.13,.56+i*.16,10),silver,1.06+i*.25,.43+i*.08,-.71);
    mesh(group,new T.SphereGeometry(.11,12,8),bronze,1.06+i*.25,.70+i*.16,-.71);
  }
  caption(group,'Khối vàng',-1.46,.40,1.2);
  caption(group,'Đất và doanh nghiệp',1.37,.40,1.40);
  return (t,current,previous) => {
    const active=blend(previous.label==='Khối vàng'?0:1,current.label==='Khối vàng'?0:1,t);
    bronze.emissive.set(0x54401c);bronze.emissiveIntensity=.26*(1-active);
    cropM.emissive.set(0x555244);cropM.emissiveIntensity=.40*active;
    for(const [i,plant] of plants.entries()) {
      plant.scale.y=.62+.38*active;
      plant.rotation.z=Math.sin(i*.71+t*8)*Math.sin(Math.PI*t)*.23*active;
    }
  };
}

function dividends(group,chapter) {
  const pale=physical(PALETTE.silver,{metalness:.47});
  const dark=physical(PALETTE.basalt);
  const brass=physical(PALETTE.brass,{metalness:.39});
  const track=tube(group,[[-2.08,.12,.73],[-1.14,.08,-.59],[.38,.08,-.93],[1.78,.12,.58]],.026,brass);
  const stacks=chapter.states.map(({amount},i) => {
    const x=i===0?-2.08:1.78,z=i===0?.73:.58;
    mesh(group,new T.CylinderGeometry(.76,.80,.11,50),dark,x,.065,z);
    const height=amount/704*1.96;
    const stack=new T.Group();stack.position.set(x,.14,z);group.add(stack);
    const n=i===0?4:24;
    const pitch=height/n, thickness=pitch*.71;
    const coinShape=new T.CylinderGeometry(.50,.50,thickness,52);
    for(let j=0;j<n;j++) mesh(stack,coinShape,i===0?pale:brass,0,(j+1)*pitch-thickness/2,0);
    caption(group,i===0?'1994 · 75 triệu':'2022 · 704 triệu',x,height+.49,z);
    const halo=mesh(group,new T.TorusGeometry(.65,.027,8,52),i===0?pale:brass,x,.144,z);
    halo.rotation.x=-Math.PI/2;
    return {halo,stack};
  });
  const traveler=mesh(group,new T.SphereGeometry(.066,14,10),pale);
  return (t,current,previous) => {
    const end=current.amount===704?1:0;
    const start=previous.amount===704?1:0;
    traveler.visible=t<1;
    track.getPoint(start===end?(end?t:1-t):blend(start,end,t),traveler.position);
    stacks.forEach(({halo},i)=> {halo.visible=i===end;halo.scale.setScalar(1+Math.sin(t*Math.PI)*.16);});
  };
}

const scenes={earnings,moat,assets,dividends};

export function createScene(container,target,onLoss) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.55));
  renderer.outputColorSpace=T.SRGBColorSpace;
  const world=new T.Scene();const camera=new T.OrthographicCamera(-4,4,3,-3,.1,60);
  const group=new T.Group();world.add(group);
  world.add(new T.HemisphereLight(0xf7f5ec,0x626264,2.25));
  const key=new T.DirectionalLight(0xfff5e5,2.8);key.position.set(-3,7,4);world.add(key);
  const edge=new T.DirectionalLight(0xdedcda,1.75);edge.position.set(4,2,-5);world.add(edge);
  const plinth=mesh(world,new T.CylinderGeometry(2.94,2.98,.076,72),physical(0x1d1c1b,{roughness:.86}),0,-.055,0);
  const rim=mesh(world,new T.TorusGeometry(2.93,.012,7,100),physical(0x524e48),0,-.012,0);rim.rotation.x=-Math.PI/2;
  let yaw=.46,frame=0,disposed=false,active=false,chapter,state,apply,pointer;
  let transition,scrollImpulse=0,scrollTurn=0,lastFrame=0;

  function draw() {
    if (!active || disposed || !target.clientHeight) return;
    const angle=yaw+scrollTurn;
    camera.position.set(Math.sin(angle)*8.0,5.7+scrollTurn*2.6,Math.cos(angle)*8.0);
    key.position.x=-3+scrollTurn*4.5;
    camera.lookAt(0,.62,0);
    renderer.render(world,camera);
  }
  function resize() {
    const {width,height}=target.getBoundingClientRect();
    if (!width || !height || disposed) return;
    const aspect=width/height;
    const vertical=plinth.visible ? Math.max(4.8,6.65/aspect) : Math.max(3.9,5.7/aspect);
    Object.assign(camera,{left:-vertical*aspect/2,right:vertical*aspect/2,top:vertical/2,bottom:-vertical/2});
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    draw();
  }
  function scheduleFrame() {
    if (!frame) frame=requestAnimationFrame(tick);
  }

  function tick(now) {
    frame=0;
    if (!active || disposed) return;
    const dt=lastFrame ? clamp(now-lastFrame,1,34) : 16;
    lastFrame=now;
    if (transition) {
      const {start,duration,to,from}=transition;
      const elapsed=clamp((now-start)/duration,0,1);
      apply(elapsed*elapsed*(3-2*elapsed),to,from);
      if (elapsed===1) transition=undefined;
    }
    // Reading scroll changes the viewpoint, independently of the numerical keyframes.
    scrollTurn=blend(scrollTurn,scrollImpulse,1-Math.exp(-dt/55));
    scrollImpulse*=Math.exp(-dt/115);
    if (Math.abs(scrollImpulse)+Math.abs(scrollTurn)<.001) scrollImpulse=scrollTurn=0;
    draw();
    if (transition || scrollTurn) scheduleFrame();
    else lastFrame=0;
  }

  function resetScroll() {
    scrollImpulse=scrollTurn=0;
    draw();
  }

  function nudge(pixels) {
    if (!pixels || !apply || disposed || pointer) return;
    active=true;
    scrollImpulse=clamp(scrollImpulse+pixels*.0017,-.15,.15);
    scheduleFrame();
  }

  function pause() {
    active=false;
    transition=undefined;
    scrollImpulse=scrollTurn=lastFrame=0;
    cancelAnimationFrame(frame);
    frame=0;
  }

  function show(next,index,{animate=false}={}) {
    if(disposed)return;
    active=true;
    transition=undefined;
    const item=next.states[index];
    let previous=state??item;
    if(next!==chapter) {
      disposeGroup(group);
      const classic = scenes[next.kind];
      plinth.visible = rim.visible = !!classic;
      apply = classic ? classic(group,next) : buildLetterScene(group,next,{mesh,physical,tube,caption});
      chapter=next;
      previous=item;
    }
    state=item;
    if (animate && previous!==item) {
      transition={start:performance.now(),duration:next.duration ?? 1550,to:item,from:previous};
      scheduleFrame();
    } else {
      apply(1,item,item);
    }
    resize();
  }
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();onLoss();});
  renderer.domElement.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    pointer={id:event.pointerId,x:event.clientX,yaw};
    renderer.domElement.setPointerCapture(event.pointerId);
  });
  renderer.domElement.addEventListener('pointermove',event=>{
    if(pointer?.id!==event.pointerId)return;
    yaw=clamp(pointer.yaw+(event.clientX-pointer.x)*.007,-.85,1.05);draw();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']) renderer.domElement.addEventListener(name,()=>{pointer=undefined;});
  const observer=new ResizeObserver(resize);
  observer.observe(target);
  container.append(renderer.domElement);
  function dispose() {
    if(disposed)return;
    pause();disposed=true;
    observer.disconnect();
    disposeGroup(world);
    renderer.dispose();
    renderer.domElement.remove();
  }
  return {show,nudge,resetScroll,pause,dispose};
}
