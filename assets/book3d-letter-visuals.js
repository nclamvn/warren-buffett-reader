import * as T from './vendor/three-r180/three.module.min.js';

const TAU = Math.PI * 2;
const mix = T.MathUtils.lerp;
const pale = 0xe2ded2;
const gold = 0xc9a475;
const steel = 0x7d8589;
const slate = 0x363a3f;

const lineArc = (radius, y, start = 0, end = TAU, count = 36) =>
  Array.from({length:count + 1}, (_, i) => {
    const a = mix(start, end, i / count);
    return [Math.cos(a) * radius, y, Math.sin(a) * radius];
  });

const smooth = x => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export function buildLetterScene(root, chapter, {mesh,physical,tube,caption}) {
  const {kind,states} = chapter;
  const metal = physical(pale,{roughness:.42,metalness:.28});
  const bronze = physical(gold,{roughness:.41,metalness:.38});
  const rock = physical(slate);
  const neutral = physical(steel,{metalness:.21});
  const light = physical(gold,{emissive:0x5c431f,emissiveIntensity:.6});
  const glass = physical(steel,{transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide});
  const hues = [metal,bronze];
  const data = states.map(state => state.magnitude);
  const numeric = data.every(Number.isFinite);
  const maximum = numeric ? Math.max(...data.map(Math.abs)) || 1 : 1;
  const ratios = numeric ? data.map(n => n / maximum) : [1,1];
  const stage = (x=0,z=0,r=2.2) => mesh(root,new T.CylinderGeometry(r,r+.05,.09,60),rock,x,-.055,z);
  const ring = (parent,r,y,material=neutral,x=0,z=0,thickness=.028,arc=TAU) => {
    const obj = mesh(parent,new T.TorusGeometry(r,thickness,7,54,arc),material,x,y,z);
    obj.rotation.x=-Math.PI/2;
    return obj;
  };
  const sphere = (parent,r,material,x=0,y=0,z=0) =>
    mesh(parent,new T.SphereGeometry(r,16,12),material,x,y,z);
  const rod = (parent,from,to,material,r=.027) => {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const m = a.clone().lerp(b,.5);
    const obj = mesh(parent,new T.CylinderGeometry(r,r,a.distanceTo(b),8),material,m.x,m.y,m.z);
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
    return obj;
  };
  const pivot = (x=0,y=0,z=0) => {
    const node = new T.Group();
    node.position.set(x,y,z);
    root.add(node);
    return node;
  };
  const tag = (index,x,y,z) => caption(root,states[index].label,x,y,z);
  const deck = (parent,w,h,d,material,x=0,y=0,z=0) =>
    mesh(parent,new T.BoxGeometry(w,h,d),material,x,y,z);
  const flow = (curve,count=10,surface=light,r=.057) =>
    Array.from({length:count},() => ({token:sphere(root,r,surface),curve}));
  const stream = (tokens,t,direction=1) => {
    for (const [i,{token,curve}] of tokens.entries()) {
      const u = T.MathUtils.euclideanModulo(i / tokens.length + t * direction,1);
      curve.getPoint(u,token.position);
      token.scale.setScalar(.45+.55*Math.sin(Math.PI*u));
    }
  };

  // Each renderer supplies both keyframes and the intervening action.
  const scenes = {
    balance() {
      stage(0,0,1.36);
      mesh(root,new T.ConeGeometry(.25,.98,6),neutral,0,.49,0);
      const arm = pivot(0,1.08,0);
      deck(arm,3.9,.075,.10,metal);
      const loads = [-1.7,1.7].map((x,i) => {
        const group=new T.Group();
        group.position.x=x;
        arm.add(group);
        for(const z of [-.36,.36]) rod(group,[0,0,0],[0,-.46,z],neutral,.012);
        mesh(group,new T.CylinderGeometry(.49,.38,.08,40),hues[i],0,-.47,0);
        const radius = numeric ? .36*Math.cbrt(Math.abs(ratios[i])) : .30;
        if (chapter.id==='brk-1982') {
          for (let coin=0;coin<(i===0?2:1);coin++) {
            mesh(group,new T.CylinderGeometry(.23,.23,.07,36),hues[i],0,-.39+coin*.09,0);
          }
        } else mesh(group,new T.IcosahedronGeometry(radius,1),hues[i],0,-.41+radius*.69,0);
        tag(i,x,.26,1.04);
        return group;
      });
      return (u,w) => {
        const target = numeric ? (ratios[0]-ratios[1])*.34 : .09;
        arm.rotation.z=w*target + Math.sin(u*Math.PI*2)*.09*(1-u);
        loads.forEach(load => { load.rotation.z=-arm.rotation.z; });
      };
    },
    sieve() {
      const locations = [1.67,1.09,.50];
      locations.forEach((y,i) => {
        ring(root,.72+i*.27,y,i===0?metal:neutral);
        for (let j=-3;j<=3;j++) {
          const x=j*.17, d=Math.sqrt((.68+i*.21)**2-x*x);
          rod(root,[x,y,-d],[x,y,d],neutral,.011);
        }
      });
      stage(0,0,1.5);
      const pieces = Array.from({length:14},(_,i) => {
        const angle=i*2.39, r=(i%5+2)*.082;
        return {m:sphere(root,.071,i%4===0?bronze:metal),x:Math.cos(angle)*r,z:Math.sin(angle)*r};
      });
      tag(0,-1.45,2.05,0);tag(1,1.1,.3,1.12);
      return (u,w) => pieces.forEach(({m,x,z},i) => {
        const shift = smooth(w*1.28 - i*.015);
        const layer = i%4===0 ? 1.19 : i%4===1 ? .60 : .12;
        m.position.set(x*(1+shift), mix(2.2+(i%3)*.1,layer,shift),z*(1+shift));
      });
    },
    mirror() {
      stage(0,0,2.12);
      const partition=deck(root,1.9,1.48,.045,glass,0,.79,0);
      partition.rotation.y=Math.PI/2;
      const tax = chapter.id==='bpl-169' || chapter.id==='brk-2003';
      if (tax) {
        for (let i=0;i<8;i++) rod(root,[.68,.32,-.55+i*.16],[.68,1.28,-.55+i*.16],neutral,.017);
      }
      const equalCash = chapter.id==='brk-2012';
      const insurance = chapter.id==='brk-1974';
      const routes = [-1,1].map((side,i) => {
        const top = insurance ? (i===0?.44:1.13) : .82;
        const path = tube(root,[[side*2,.35,.72],[side*1.65,top,.4],[side*.8,top,0],[0,.62,-.51]],.025,hues[i]);
        tag(i,side*1.45,.39,1.26);
        return flow(path,tax && i===1?12:8,hues[i]);
      });
      return (u,w) => {
        if (equalCash) partition.rotation.y=Math.PI/2+.27*Math.sin(w*Math.PI);
        routes.forEach((tokens,i) => {
          stream(tokens,.9*u*(i===0 || equalCash ? 1 : -1)+(i===0?w:-w)*.18);
          if (tax && i===1) tokens.forEach(({token},j) => {token.visible=j<8 || token.position.x>.68;});
        });
      };
    },
    fork() {
      const stem = tube(root,[[0,.34,1.57],[0,.45,.62],[0,.68,0]],.045,metal);
      const insurance = chapter.id==='brk-1967';
      const allocation = chapter.id==='brk-2010';
      const routes = [-1,1].map((s,i) => {
        const cx=s*1.57;
        ring(root,.51,.36,hues[i],cx,-.63,.036);
        const path = tube(root,[[0,.68,0],[s*.51,.91,-.4],[cx,.65,-.63]],.040,hues[i]);
        tag(i,cx,.26,.57);
        return flow(path,8,hues[i]);
      });
      sphere(root,.18,bronze,0,.68,0);
      const common = flow(stem,7,metal);
      const options = allocation ? [-.63,0,.63].map((x,i) => {
        const split=tube(root,[[1.57,.65,-.63],[1.0+x,.48,-1.19],[.95+x,.29,-1.57]],.018,neutral);
        const piece=mesh(root,new T.IcosahedronGeometry(.14,0),hues[i%2],.95+x,.36,-1.57);
        return {split,piece};
      }) : [];
      return (u,w) => {
        stream(common,u);
        routes.forEach((tokens,i) => {
          stream(tokens,u+.34*i);
          tokens.forEach(({token})=> {token.visible=insurance && i===0 || (i===0?w<.78:w>.21);});
        });
        for(const [i,{split,piece}] of options.entries()) {
          split.getPoint(smooth(w*1.58-i*.21),piece.position);
          piece.scale.setScalar(smooth(w*1.55-i*.18));
        }
      };
    },
    strata() {
      const layers=pivot();
      for(let i=0;i<5;i++) {
        deck(layers,2.4-i*.12,.072,1.64, i%2?rock:neutral,0,.12+i*.11,0);
        for(let j=1;j<6;j++) deck(layers,.014,.016,1.36,bronze,-1+j*.27,.165+i*.11,0);
      }
      const lid = pivot(0,.79,-.61);
      deck(lid,2.39,.085,1.54,metal,0,0,.71);
      for(let i=0;i<7;i++) {
        const offset=i*.216;
        deck(lid,2.15,.017,.016,rock,0,.051,.12+offset);
        deck(lid,.017,.017,1.39,rock,-1.05+i*.345,.053,.69);
      }
      tag(0,-1.3,1.76,-.31);tag(1,1.39,.55,1.17);
      return (u,w) => {
        if (numeric) {
          lid.visible = false;
          layers.scale.set(1,Math.abs(mix(ratios[0],ratios[1],w))+.001,1);
        } else {
          lid.rotation.x=-w*1.02;
          layers.position.z=.17*w;
        }
      };
    },
    rail() {
      const x = [-2.46,-1.35,0,1.34,2.45];
      const route = z => tube(root,x.map((n,i)=>[n,.24,z+.48*Math.sin(i*Math.PI/2)]),.032,neutral);
      const routeA=route(-.11), routeB=route(.29);
      for (let i=0;i<=22;i++) {
        const a=routeA.getPoint(i/22), b=routeB.getPoint(i/22);
        rod(root,[a.x,.20,a.z-.12],[b.x,.20,b.z+.12],rock,.037);
      }
      const cabin=pivot();
      deck(cabin,.84,.14,.44,bronze,0,.12,0);
      if (['brk-2009','brk-2015','brk-2019','brk-2021'].includes(chapter.id)) {
        deck(cabin,.79,.20,.40,bronze,0,.22,0);
        deck(cabin,.31,.27,.41,metal,.22,.36,0);
      } else if (chapter.id==='brk-1972') {
        for (let i=0;i<5;i++) mesh(cabin,new T.CylinderGeometry(.16,.16,.027,30),metal,0,.22+i*.04,0);
      } else {
        for (let i=0;i<3;i++) {
          const slip=deck(cabin,.47,.032,.31,hues[i%2],0,.24+i*.048,0);
          slip.rotation.y=(i-1)*.17;
        }
      }
      for(const x of [-.24,.25]) for(const z of [-.23,.23]) {
        mesh(cabin,new T.CylinderGeometry(.095,.095,.068,16),rock,x,-.023,z).rotation.x=Math.PI/2;
      }
      tag(0,-1.72,.75,.84);tag(1,1.7,.75,.81);
      return (u,w) => {
        routeA.getPoint(.065+.87*w,cabin.position);
        cabin.position.z+=.20;
        const tangent=routeA.getTangent(.065+.87*w);
        cabin.rotation.y=-Math.atan2(tangent.z,tangent.x);
      };
    },
    iris() {
      const leaves=Array.from({length:9},(_,i) => {
        const hinge=pivot();
        const shape=new T.Shape();
        shape.moveTo(-.04,0);shape.lineTo(.90,-.29);shape.quadraticCurveTo(1.21,.19,.92,.59);shape.lineTo(.19,.44);shape.closePath();
        const metalLeaf=mesh(hinge,new T.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:false}),i%2 ? neutral : metal);
        metalLeaf.rotation.x=-Math.PI/2;
        return hinge;
      });
      ring(root,1.47,.32,bronze,0,0,.06);
      const jewel=mesh(root,new T.IcosahedronGeometry(.32,0),bronze,0,.3,0);
      tag(0,-1.56,.48,.87);tag(1,1.5,.48,.87);
      return (u,w) => {
        for(const [i,leaf] of leaves.entries()) {
          const a=i*TAU/9, radius=mix(.43,.85,w);
          leaf.position.set(Math.cos(a)*radius,.31+i*.008,Math.sin(a)*radius);
          leaf.rotation.y=-a+w*.71;
        }
        jewel.rotation.y=w*.84;
        jewel.scale.setScalar(.75+w*.32);
      };
    },
    mosaic() {
      stage(0,0,1.57);
      const shares=numeric ? ratios.map(Math.abs) : [1,1];
      const division=shares[0]/(shares[0]+shares[1]);
      const wedges=[];
      if (chapter.id==='bpl-157') wedges.push([division,hues[0],0],[(1-division)/2,hues[1],1],[(1-division)/2,neutral,1]);
      else if (chapter.id==='bpl-103') wedges.push([division/2,hues[0],0],[division/2,neutral,0],[1-division,hues[1],1]);
      else wedges.push([division,hues[0],0],[1-division,hues[1],1]);
      let start=0;
      const sectors=wedges.map(([size,mat,index])=> {
        const arc=size*TAU, angle=start+arc/2;
        const shape=mesh(root,new T.CylinderGeometry(1.31,1.31,.15,Math.max(8,Math.round(70*size)),1,false,start+.012,Math.max(.01,arc-.024)),mat,0,.22,0);
        start+=arc;
        return {shape,angle,index};
      });
      tag(0,-1.58,.48,1.03);tag(1,1.52,.48,1.03);
      return(u,w) => sectors.forEach(({shape,angle,index}) => {
        const matches = index===0 ? 1-w : w;
        shape.position.set(Math.sin(angle)*matches*.37,.21+matches*.14,Math.cos(angle)*matches*.37);
      });
    },
    lens() {
      const backdrop=pivot();
      deck(backdrop,3.1,1.56,.075,rock,0,.82,-.13);
      const tracks=ratios.map((v,i)=> {
        const len=numeric ? Math.abs(v)*2.55 : (i===0?.96:2.1);
        const rod3=deck(backdrop,len,.15,.15,hues[i],-1.31+len/2,1.12-i*.60,0);
        return rod3;
      });
      const optic = pivot();
      mesh(optic,new T.TorusGeometry(.50,.052,9,52),bronze);
      mesh(optic,new T.SphereGeometry(.47,32,16),glass).scale.z=.20;
      rod(optic,[.35,-.36,0],[.68,-.69,0],bronze,.046);
      tag(0,-1.54,.35,.64);tag(1,1.51,.35,.72);
      return (u,w) => {
        optic.position.set(mix(-.91,.78,w),mix(1.23,.70,w),.50);
        tracks[0].scale.y=1.12-.12*w;
        tracks[1].scale.y=.88+.24*w;
      };
    },
    orbit() {
      mesh(root,new T.IcosahedronGeometry(.66,1),bronze,0,.70,0);
      const paths = [1.10,1.60,2.02].map((r,i) => tube(root,lineArc(r,.20+i*.21,.31*i,.31*i+TAU-.012),.018,i===1?bronze:neutral));
      const points = paths.map((route,i)=>flow(route,2+i,i===1?bronze:metal,.104-.01*i));
      tag(0,-1.54,.45,1.15);tag(1,1.59,.4,1.24);
      return (u,w) => points.forEach((list,i) => stream(list,(u*(.23+.08*i)+w*.12)*(i===0?-1:1)));
    },
    wave() {
      rod(root,[-2.5,.68,0],[2.5,.68,0],neutral,.019);
      const traces=states.map((_,i) => {
        const samples=Array.from({length:25},(_,j)=>{
          const p=j/24;
          const signed=numeric ? ratios[i] : (data[0]<0 ? -1 : 1)*(i===0 ? .76 : .39);
          return [mix(-2.3,2.3,p),.70+p*signed*.63,i*.59+Math.sin(p*Math.PI)*.09];
        });
        const path=tube(root,samples,.027,hues[i]);
        return {path,token:sphere(root,.092,hues[i])};
      });
      tag(0,-1.6,1.64,.02);tag(1,1.5,.28,1.02);
      return (u,w) => traces.forEach(({path,token},i) => {
        path.getPoint(Math.max(.05, i===0 ? Math.min(1,.26+w*.74) : w),token.position);
        token.scale.setScalar(1+.17*Math.sin(u*Math.PI));
      });
    },
    lock() {
      stage(0,0,1.6);
      const parts=[pivot(-1.08,.25,0),pivot(1.08,.25,0)];
      for (const [i,part] of parts.entries()) {
        deck(part,1.06,1.26,.085,hues[i],i===0?.53:-.53,.64,0);
        for(let s=1;s<=3;s++) deck(part,.65,.014,.018,rock,i===0?.53:-.53,s*.24,.054);
      }
      const latch=mesh(root,new T.TorusGeometry(.18,.042,9,32),bronze,0,1.01,.16);
      tag(0,-1.45,.46,.85);tag(1,1.52,.45,.85);
      return (u,w) => {
        parts[0].rotation.y=(1-w)*1.26;parts[1].rotation.y=-(1-w)*1.26;
        latch.rotation.z=w*Math.PI*.5;
        latch.position.z=.16+(1-w)*.39;
      };
    },
    bridge() {
      [-.56,.56].forEach((z,i) => {
        const path=tube(root,[[-2.15,.16,z],[-1.22,.62,z],[0,.94,z],[1.25,.62,z],[2.12,.16,z]],.064,hues[i]);
        for (let j=1;j<7;j++) {
          const p=path.getPoint(j/7);
          rod(root,[p.x,.03,z],[p.x,p.y,z],rock,.035);
        }
      });
      const crossing = tube(root,[[-2.12,.3,0],[-1.22,.75,0],[0,1.06,0],[1.24,.76,0],[2.12,.3,0]],.047,metal);
      const vehicle=mesh(root,new T.OctahedronGeometry(.19),bronze);
      tag(0,-1.55,.45,1.08);tag(1,1.51,.45,1.08);
      return (u,w) => {
        crossing.getPoint(w,vehicle.position);
        vehicle.position.y+=.23;
        vehicle.rotation.z=-w*TAU;
      };
    },
    calendar() {
      const r=1.46;
      ring(root,r,.17,neutral,0,0,.039);
      for(let i=0;i<31;i++) {
        const a=i*TAU/31,x=Math.cos(a),z=Math.sin(a);
        rod(root,[x*1.26,.175,z*1.26],[x*r,.175,z*r],i%5===0?bronze:neutral,.019);
      }
      const hand=pivot(0,.23,0);
      deck(hand,1.40,.039,.09,metal,.70,0,0);
      sphere(root,.115,bronze,0,.24,0);
      tag(0,-1.55,.52,1.05);tag(1,1.59,.51,1.07);
      return(u,w) => { hand.rotation.y=mix(-.4,-2.12,w); };
    },
    prism() {
      const prism=pivot(0,.94,0);
      mesh(prism,new T.OctahedronGeometry(.82,0),glass);
      mesh(prism,new T.OctahedronGeometry(.28,0),bronze);
      for(const [i,z] of [-.48,0,.48].entries()) {
        const path=tube(root,[[-2.2,.8,.30],[0,.91,0],[1.8,.68+i*.29,z]],.022,i===1?bronze:metal);
        const token=sphere(root,.055,hues[i%2]);
        prism.userData[i]={path,token};
      }
      tag(0,-1.52,.41,.89);tag(1,1.55,.41,1.01);
      return (u,w) => {
        prism.rotation.y=.31+w*1.19;prism.rotation.z=.21*Math.sin(w*Math.PI);
        Object.values(prism.userData).forEach(({path,token},i) => path.getPoint((.08+w*.84+i*.05)%1,token.position));
      };
    },
    radar() {
      for(let i=1;i<=4;i++) ring(root,i*.47,.13,neutral,0,0,.012);
      const beam=pivot(0,.17,0);
      const surface=physical(gold,{opacity:.34,transparent:true,depthWrite:false,side:T.DoubleSide});
      const wedge=mesh(beam,new T.CircleGeometry(1.88,24,.1,.57),surface);
      wedge.rotation.x=-Math.PI/2;
      const pings = Array.from({length:11},(_,i) => {
        const radius=.44+(i%4)*.45, angle=i*2.4;
        return {token:sphere(root,.06, i===10?bronze:metal,Math.cos(angle)*radius,.26,Math.sin(angle)*radius), angle};
      });
      tag(0,-1.51,.40,1.04);tag(1,1.57,.40,1.08);
      return (u,w) => {
        beam.rotation.y=w*TAU;
        pings.forEach(({token,angle},i) => {
          token.visible=i!==10 || w>.42;
          token.scale.setScalar(1+.68*Math.max(0,Math.cos(w*TAU-angle))**12);
        });
      };
    },
    lattice() {
      const nodes = Array.from({length:12},(_,i) => {
        const a=i*2.39996,r=.5+(i%4)*.39;
        return [Math.cos(a)*r,.24+(i%3)*.53,Math.sin(a)*r];
      });
      nodes.forEach((n,i)=> { if (i>0) rod(root,n,nodes[Math.floor((i-1)/2)],neutral,.023); });
      const beads=nodes.map((n,i) => sphere(root,.12,i%3===0?bronze:metal,...n));
      const reserves = numeric && mesh(root,new T.SphereGeometry(1.32,24,17),glass,0,.70,0);
      tag(0,-1.5,.38,1.15);tag(1,1.55,.38,1.12);
      return (u,w) => {
        if (reserves) reserves.scale.setScalar(Math.cbrt(Math.abs(mix(ratios[0],ratios[1],w))));
        beads.forEach((bead,i) => {
          if (chapter.id==='bpl-143') {
            bead.visible=i<11 || w>.68;
            return;
          }
          const reached=Math.max(0,Math.cos((w*12-i)*.85));
          bead.scale.setScalar(.42+reached*.88);
        });
      };
    },
    shield() {
      stage(0,0,1.55);
      const hub=mesh(root,new T.DodecahedronGeometry(.48,0),bronze,0,.55,0);
      const band=pivot(0,.13,0);
      for(let i=0;i<4;i++) {
        const shell=mesh(band,new T.SphereGeometry(1.27+i*.02,28,12,i*TAU/4,1.44,0,1.44),glass);
        shell.rotation.y=.15*i;
      }
      const rain=Array.from({length:16},(_,i)=>sphere(root,.046,metal,Math.sin(i*2.4)*1.7,1.4,Math.cos(i*2.4)*1.7));
      tag(0,-1.63,.43,.91);tag(1,1.58,.45,.96);
      return (u,w) => {
        band.scale.setScalar(.79+.26*w);
        band.rotation.y=.75*w;
        hub.rotation.y=.32*w;
        rain.forEach((drop,i)=> {
          const t=(.035*i+.85*w)%1;
          drop.position.y=1.98-1.63*t;
          drop.scale.setScalar(.55+.45*Math.sin(t*Math.PI));
        });
      };
    },
    helix() {
      const coils=states.map((_,i)=>{
        const curve=tube(root,Array.from({length:73},(_,j)=>{
          const p=j/72,a=p*TAU*2,r=.28+p*.35;
          return [-1.06+2.12*i+Math.sin(a)*r,.12+p*(numeric ? Math.max(.10,Math.abs(ratios[i])*1.79) : 1.39-.35*i),Math.cos(a)*r];
        }),.031,hues[i]);
        tag(i,-1.22+2.44*i,.41,1.04);
        return {curve,token:sphere(root,.105,hues[i])};
      });
      return(u,w) => coils.forEach(({curve,token},i)=> curve.getPoint(Math.min(1,.04+w*.96),token.position));
    },
    signal() {
      const rings=[.28,.58,.89,1.2,1.51].map(r=>ring(root,r,.18));
      mesh(root,new T.ConeGeometry(.22,.93,6),metal,0,.51,0);
      const signal=sphere(root,.14,bronze,0,1.07,0);
      tag(0,-1.55,.43,1.01);tag(1,1.55,.43,1.01);
      return (u,w)=> {
        signal.scale.setScalar(.3+.7*w);
        rings.forEach((r,i)=>{ r.scale.setScalar(.92+.10*Math.sin((w*1.7-i*.19)*TAU));r.visible=w*1.4+.25>i*.24; });
      };
    },
    pendulum() {
      rod(root,[-1.68,2.03,0],[1.68,2.03,0],metal,.038);
      for(const x of [-1.68,1.68]) rod(root,[x,.03,0],[x,2.03,0],rock,.042);
      const swing=pivot(0,1.99,0);
      rod(swing,[0,0,0],[0,-1.40,0],metal,.025);
      sphere(swing,.24,bronze,0,-1.4,0);
      ring(root,1.43,.09,neutral);
      tag(0,-1.48,.39,.88);tag(1,1.44,.39,.92);
      return (u,w)=> { swing.rotation.z=(1-w*.41)*Math.cos(w*TAU*1.14)*.82; };
    },
    cart() {
      const track=tube(root,[[-2.30,.16,.2],[-1.04,.46,-.23],[.45,.42,-.32],[2.23,.14,.33]],.038,neutral);
      const trolley=pivot();
      deck(trolley,.88,.08,.54,neutral,0,.14,0);
      for(const x of [-.28,.29]) for(const z of [-.29,.29]) mesh(trolley,new T.CylinderGeometry(.12,.12,.08,20),metal,x,.07,z).rotation.x=Math.PI/2;
      const cargo=Array.from({length:9},(_,i)=>sphere(trolley,.092,i%3===0?bronze:metal,(i%3-1)*.25,.29+Math.floor(i/6)*.14,(Math.floor(i/3)%2-.5)*.22));
      tag(0,-1.51,.52,1);tag(1,1.5,.52,1.01);
      return (u,w)=>{
        track.getPoint(w*.88+.05,trolley.position);
        trolley.rotation.z=chapter.id==='bpl-132' ? -smooth(w*1.8-.7)*.98 : Math.sin(w*Math.PI)*.1;
        cargo.forEach((fruit,i)=>{ fruit.position.y=.29+Math.floor(i/6)*.14+Math.sin(w*Math.PI)*.18; });
      };
    },
    terrace() {
      const strips=[];
      for(let i=0;i<7;i++) {
        const lift = numeric ? Math.abs(mix(ratios[0],ratios[1],i/6))*1.24 : i*.19;
        const layer = deck(root,.59,.075,1.52,i%2===0?neutral:bronze,-1.86+i*.62,.103+lift,0);
        const base = deck(root,.57,lift,1.49,rock,-1.86+i*.62,lift/2,0);
        strips.push({layer,base});
      }
      const tracer=mesh(root,new T.DodecahedronGeometry(.16,0),metal);
      tag(0,-1.51,.43,.93);tag(1,1.54,.43,.96);
      return (u,w)=>{
        const step = Math.min(strips.length-1,Math.floor(w*strips.length));
        const spot = strips[step].layer.position;
        tracer.position.copy(spot);tracer.position.y+=.24+.10*Math.sin(w*Math.PI*7);
        strips.forEach(({layer,base},i)=>{ layer.visible=i<=step;base.visible=i<=step; });
      };
    },
    gate() {
      const arms=[pivot(-.55,.29,0),pivot(.55,.29,0)];
      for (const [i,arm] of arms.entries()) {
        rod(arm,[0,0,0],[0,1.3,0],metal,.08);
        deck(arm,.58,.045,.86,hues[i],i===0?.29:-.29,1.08,0);
        deck(arm,.58,.045,.86,hues[i],i===0?.29:-.29,.45,0);
      }
      const line=tube(root,[[0,.28,1.8],[0,.36,.5],[0,.36,-.45],[0,.27,-1.68]],.035,neutral);
      const tokens=flow(line,9,bronze);
      tag(0,-1.42,.45,.86);tag(1,1.43,.46,.95);
      return (u,w)=>{
        arms.forEach((arm,i)=> {arm.rotation.y=(i===0?1:-1)*w*.98;});
        stream(tokens,u*.72);
        tokens.forEach(({token},i)=>{token.visible=i<3+Math.floor(w*7);});
      };
    },
    loom() {
      for(const [x,z] of [[-1.78,.49],[1.78,.49],[-1.78,-.49],[1.78,-.49]]) rod(root,[x,.03,z],[x,1.46,z],rock,.053);
      const bands=[];
      for(let i=0;i<17;i++) {
        const x=-1.64+i*.205;
        bands.push(rod(root,[x,.97,-.67],[x,.88,.67],i%4===0?bronze:metal,.014));
      }
      const shuttle=mesh(root,new T.CapsuleGeometry(.10,.54,5,12),bronze,0,1.07,.10);
      shuttle.rotation.z=Math.PI/2;
      const textile = Array.from({length:10},(_,i)=>rod(root,[-1.71,.88,.09+i*.06],[1.71,.88,.09+i*.06],neutral,.023));
      tag(0,-1.48,.52,1.04);tag(1,1.49,.52,1.04);
      return(u,w)=>{
        shuttle.position.x=-1.50+3*w;
        bands.forEach((r,i)=> {r.position.y=.92+Math.sin(w*TAU*1.5-i*.43)*.054*(chapter.id==='brk-1965'?1-w:1);});
        textile.forEach((warp,i)=>{warp.visible=i<Math.floor(w*9)+1;});
      };
    },
    trap() {
      const inner=mesh(root,new T.IcosahedronGeometry(.59,0),neutral,0,.82,0);
      const jaws=[pivot(0,.28,0),pivot(0,.28,0)];
      jaws.forEach((jaw,i)=>{
        mesh(jaw,new T.TorusGeometry(1.12,.077,8,36,Math.PI),i===0?metal:bronze).rotation.z=Math.PI*i;
        for(let j=1;j<8;j++) {
          const a=Math.PI*i+j*Math.PI/8;
          mesh(jaw,new T.ConeGeometry(.065,.24,6),metal,Math.cos(a)*1.02,Math.sin(a)*1.02,0).rotation.z=a+Math.PI/2;
        }
      });
      tag(0,-1.51,.39,.88);tag(1,1.55,.39,.88);
      return(u,w)=>{
        inner.rotation.y=w*1.35;
        jaws.forEach((jaw,i)=> {jaw.rotation.x=(i?1:-1)*mix(1.26,.05,w);});
      };
    },
    envelope() {
      stage(0,0,1.40);
      const panes=Array.from({length:5},(_,i)=> {
        const p=mesh(root,new T.SphereGeometry(.37+i*.12,24,12,0,TAU,0,Math.PI*.60),i%2?glass:neutral,0,.35+i*.07,0);
        p.scale.y=.31;
        return p;
      });
      tag(0,-1.51,.43,.92);tag(1,1.55,.43,.93);
      return (u,w)=>panes.forEach((p,i)=> {p.position.set(.59*w*(i-2),.29+i*.13,.19*w*(2-i));p.rotation.y=.47*w*i;});
    },
    field() {
      const stems=[];
      const corn=chapter.id==='brk-2015';
      const seed=new T.SphereGeometry(.058,12,8);
      const stalk=new T.CylinderGeometry(.010,.014,.45,7);
      for(let row=0;row<(corn?6:5);row++){
        const z=-.89+row*.36;
        tube(root,[[-1.78,.10,z],[-.58,.16,z],[.66,.12,z],[1.65,.10,z]],.043,neutral);
        for(let col=0;col<(corn?8:7);col++){
          const x=-1.62+col*.45;
          const plant=pivot(x,.13,z);
          mesh(plant,stalk,neutral,0,.225,0);
          const grain=mesh(plant,seed,bronze,0,.38,0);
          grain.scale.set(.72,1.64,.74);
          rod(plant,[0,.16,0],[.094,.27,-.065],metal,.013);
          rod(plant,[0,.23,0],[-.103,.33,.048],metal,.013);
          stems.push(plant);
        }
      }
      if (!corn) {
        deck(root,.74,.35,.54,neutral,1.47,.30,-1.02);
        const roof=mesh(root,new T.CylinderGeometry(0,.57,.39,4),bronze,1.47,.62,-1.02);
        roof.rotation.y=Math.PI/4;
      }
      tag(0,-1.52,.40,1.25);tag(1,1.52,.40,1.25);
      return (u,w)=> stems.forEach((plant,i)=>{
        const h = numeric ? Math.abs(mix(ratios[0],ratios[1],w)) : .64+.36*w;
        plant.scale.y=h;
        plant.rotation.z=Math.sin(w*TAU-i*.24)*.15*w;
      });
    },
    swarm() {
      const amounts = chapter.id==='brk-2024' ? data : numeric ? ratios.map(r=>Math.round(48*r)) : [41,48];
      const points=[];
      for(const [i,n] of amounts.entries()) for(let j=0;j<n;j++){
        const a=j*2.399963, r=.14*Math.sqrt(j);
        points.push({p:sphere(root,.049,hues[i]),x:Math.cos(a)*r+(i===0?-1.14:1.14),z:Math.sin(a)*r,g:i,j});
      }
      tag(0,-1.55,.36,1.04);tag(1,1.55,.36,1.04);
      return(u,w)=>points.forEach(({p,x,z,j,g})=>{
        const settled=smooth((g===0?1-.19*w:w)*1.55-j*.012);
        p.scale.setScalar(.25+.75*settled);
        p.position.set(x,.16+(1-settled)*.55+Math.sin(z*4+w*TAU)*.05,z);
      });
    },
    gauge() {
      const wheel=pivot(0,.98,0);
      mesh(wheel,new T.TorusGeometry(1.02,.037,10,60,Math.PI),neutral);
      const indicator=pivot(0,.98,.11);
      deck(indicator,.93,.039,.086,bronze,.47,0,0);
      for(let j=0;j<=10;j++){
        const a=j*Math.PI/10;
        rod(wheel,[Math.cos(a)*.88,Math.sin(a)*.88,0],[Math.cos(a)*1.03,Math.sin(a)*1.03,0],metal,.018);
      }
      tag(0,-1.51,.41,.79);tag(1,1.54,.41,.79);
      return (u,w)=> {indicator.rotation.z=Math.PI*(1-mix(data[0],data[1],w)/30);};
    },
    cascade() {
      const tokens=Array.from({length:14},(_,i)=>{
        const x=-2.17+i*.335,z=.51*Math.sin(i*.44);
        return mesh(root,new T.CylinderGeometry(.12,.12,.61,5),i%4===0?bronze:metal,x,.32,z);
      });
      tag(0,-1.49,.61,.93);tag(1,1.49,.61,.93);
      return (u,w)=>tokens.forEach((piece,i)=>{
        const fall=smooth(w*3.0-i*.16);
        piece.rotation.z=-fall*1.37;piece.position.y=.31-fall*.17;
      });
    },
    press() {
      const rollers=[-.40,.38].map((z,i)=> {
        const wheel=mesh(root,new T.CylinderGeometry(.26,.26,2.4,32),hues[i],0,.83,z);
        wheel.rotation.z=Math.PI/2;
        for(const x of [-1.18,1.18]) mesh(wheel,new T.TorusGeometry(.245,.021,7,32),rock,0,x).rotation.x=Math.PI/2;
        return wheel;
      });
      const pages=Array.from({length:6},(_,i)=>deck(root,1.62,.025,.77,metal,0,.55,.16-.11*i));
      tag(0,-1.54,.39,1.12);tag(1,1.57,.39,1.12);
      return(u,w)=>{
        rollers.forEach((wheel,i)=> {wheel.rotation.y=(i===0?1:-1)*w*TAU;});
        pages.forEach((p,i)=>{p.position.z=.1+.125*i+smooth(w*1.9-i*.13)*1.21;p.position.y=.53-.045*i;});
      };
    },
    fly() {
      ring(root,.77,.16,neutral,-1.55,.14);
      mesh(root,new T.DodecahedronGeometry(.54,1),metal,-1.55,.61,.14);
      const route=tube(root,[[1.81,.30,1.0],[1.02,.85,.52],[.65,1.56,-.13],[1.03,2.0,-.53],[2.26,1.67,-.91]],.018,neutral);
      const jet=pivot();
      mesh(jet,new T.CapsuleGeometry(.104,.65,5,14),metal).rotation.x=Math.PI/2;
      mesh(jet,new T.ConeGeometry(.46,.63,3),bronze,0,0,-.04).scale.set(1,.16,1);
      tag(0,-1.48,.41,1);tag(1,1.47,.43,1);
      return(u,w)=>{
        route.getPoint(w,jet.position);
        const v=route.getTangent(w);
        jet.rotation.y=Math.atan2(v.x,v.z);
        jet.rotation.x=-.28*Math.sin(w*Math.PI);
      };
    },
    forest() {
      const centers=[[-1.4,-.45],[-.37,-.9],[.80,-.94],[1.48,.08],[-.05,.72]];
      const woods=centers.map(([x,z],group)=>{
        const stand=pivot(x,.02,z);
        for(let i=0;i<6;i++){
          const ox=Math.sin(i*2.39)*.40,oz=Math.cos(i*2.39)*.42,h=.43+i*.071;
          mesh(stand,new T.CylinderGeometry(.023,.042,h,8),neutral,ox,h/2,oz);
          mesh(stand,new T.ConeGeometry(.17,h*.70,10),group===4?bronze:metal,ox,h*.81,oz);
        }
        ring(stand,.61,.015,neutral);
        return stand;
      });
      tag(0,-1.45,.5,1.35);tag(1,1.39,.5,1.33);
      return(u,w)=>woods.forEach((stand,i)=>{
        stand.scale.setScalar(i===0 ? 1.16-.16*w : .35+.65*smooth(w*1.48-(i-1)*.10));
        stand.rotation.y=.17*w*i;
      });
    },
    forge() {
      const dies=[pivot(0,.33,0),pivot(0,1.79,0)];
      for (const [i,die] of dies.entries()) {
        mesh(die,new T.CylinderGeometry(.71,.81,.19,8),hues[i]);
        mesh(die,new T.CylinderGeometry(.32,.48,.36,8),neutral,0,i===0?-.19:.19,0);
      }
      const part = mesh(root,new T.TorusKnotGeometry(.43,.127,64,8,2,3),bronze,0,.93,0);
      tag(0,-1.51,.43,.94);tag(1,1.54,.43,.94);
      return(u,w)=>{
        dies[1].position.y=1.80-.55*Math.sin(Math.PI*w);
        part.rotation.set(.29+w,.24+w*.74,0);
        part.scale.setScalar(1-.30*w);
      };
    },
    blueprint() {
      const layout=[[-.91,.19,-.46],[.91,.19,-.46],[.91,.19,.55],[-.91,.19,.55]];
      const skeleton=pivot();
      for (const [i,p] of layout.entries()) {
        rod(root,p,layout[(i+1)%4],bronze,.028);
        rod(skeleton,p,[p[0],1.33,p[2]],metal,.038);
        rod(skeleton,[p[0],1.33,p[2]],[0,1.86,.04],neutral,.038);
      }
      for (let j=0;j<6;j++) rod(root,[-1.4,.18,-1+j*.4],[1.4,.18,-1+j*.4],neutral,.009);
      tag(0,-1.47,.49,1.09);tag(1,1.46,.49,1.09);
      return(u,w)=> {skeleton.scale.y=.026+.974*smooth(w);};
    },
    hinge() {
      const center=pivot(0,.35,0);
      mesh(center,new T.CylinderGeometry(.10,.10,.89,28),bronze);
      rod(root,[-2.1,.35,0],[0,.35,0],neutral,.054);
      deck(center,1.92,.15,.24,metal,.96,0);
      const marker=mesh(center,new T.ConeGeometry(.19,.36,4),bronze,1.81,0,0);
      marker.rotation.z=-Math.PI/2;
      ring(root,1.76,.18,neutral,0,0,.018,Math.PI*.45).rotation.z=.13;
      tag(0,-1.46,.51,.94);tag(1,1.49,.51,.97);
      return(u,w)=> {center.rotation.y=(1-smooth(w*1.10))*.78-.085*Math.sin(w*TAU);};
    },
    joinery() {
      const top = deck(root,2.15,.14,1.37,bronze,0,1.10,0);
      const corners=[[-.84,-.50],[.84,-.50],[.84,.50],[-.84,.50]];
      const legs=corners.map(([x,z])=>rod(root,[x,.03,z],[x,1.08,z],metal,.067));
      const fittings=corners.map(([x,z])=>ring(root,.15,1.02,neutral,x,z,.023));
      tag(0,-1.52,.43,.86);tag(1,1.49,.43,.84);
      return(u,w)=>{
        const join=smooth(w*1.65);
        top.position.y=1.10+(1-smooth(w*1.3-.28))*.65;
        corners.forEach(([x,z],i)=>{
          legs[i].position.x=x*(1.58-.58*join);
          legs[i].position.z=z*(1.50-.50*join);
          legs[i].rotation.z=(1-join)*Math.sign(x)*.34;
          fittings[i].scale.setScalar(.72+.28*join);
        });
      };
    },
    spool() {
      const spools=[-1.38,0,1.38].map((x,i)=>{
        const roller=pivot(x,.48,.08);
        mesh(roller,new T.CylinderGeometry(.30,.30,1.07,28),hues[i%2]).rotation.x=Math.PI/2;
        for (const z of [-.56,.56]) ring(roller,.33,0,rock,0,z,.046).rotation.x=0;
        for (let n=0;n<8;n++) {
          const a=n*TAU/8;
          rod(roller,[.31*Math.cos(a),.31*Math.sin(a),-.53],[.31*Math.cos(a),.31*Math.sin(a),.53],neutral,.021);
        }
        return roller;
      });
      tag(0,-1.48,.88,-.79);tag(1,1.47,.31,1.11);
      return(u,w)=>spools.forEach((roller,i)=>{
        const stop = Math.min(1,w*(1.75-i*.30));
        roller.rotation.z=TAU*(1-(1-stop)**3);
        roller.position.y=.48-(w*.13)*i;
      });
    },
    gift() {
      const routes=[[-1.92,15],[-.57,4],[.71,4],[1.91,4]].map(([x,n],i)=>{
        const path=tube(root,[[0,.82,1.31],[x*.4,1.10,.43],[x,.66,-.39],[x,.24,-.83]],.025,i===0?bronze:metal);
        ring(root,.29,.14,i===0?bronze:metal,x,-.83,.021);
        caption(root,i===0?'1,5 triệu':'400.000',x,.45,-1.11);
        return flow(path,n,i===0?bronze:metal,.042);
      });
      tag(0,-1.43,.41,1.15);tag(1,1.49,.41,1.16);
      return(u,w)=>routes.forEach(tokens=>stream(tokens,w*.92));
    },
    relay() {
      const baton=mesh(root,new T.CapsuleGeometry(.088,.84,7,22),bronze);
      const paths=[[-1.61,.42,.41],[0,1.03,-.05],[1.51,.48,.37]];
      const transfer=tube(root,paths,.022,neutral);
      paths.filter((_,i)=>i!==1).forEach(([x,y,z],i)=>{
        ring(root,.61,.22,metal,x,z);
        if(i===1) mesh(root,new T.SphereGeometry(.64,24,16,0,TAU,0,Math.PI*.61),glass,x,.19,z);
      });
      tag(0,-1.49,.59,1.30);tag(1,1.48,.59,1.32);
      return(u,w)=>{
        transfer.getPoint(w,baton.position);
        baton.position.y+=.16;
        baton.rotation.set(Math.PI/2,.89*w,1.07-.52*w);
      };
    }
  };

  const action = scenes[kind]();
  return (u,current,previous) => {
    const a = previous === states[0] ? 0 : 1;
    const b = current === states[0] ? 0 : 1;
    action(u,mix(a,b,u));
  };
}
