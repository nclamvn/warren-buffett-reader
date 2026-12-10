import {nodes, relations} from "./decision-data.js";

const root = document.getElementById("buffett-studio");
const get = selector => root.querySelector(selector);
const field = get(".bs-field");
const buttons = [...root.querySelectorAll("[data-n]")];
const sourceButtons = [...root.querySelectorAll("[data-source-node]")];
const tabButtons = [...root.querySelectorAll("[data-panel]")];
const projectionButtons = [...root.querySelectorAll("[data-projection]")];
const theme = get("[data-theme]");
const slider = get("input");
const themeStorageKey = "wb-archive-theme";
const themeColor = document.querySelector('meta[name="theme-color"]');
const usd = new Intl.NumberFormat("vi-VN", {signDisplay: "exceptZero", maximumFractionDigits: 1});
const sg = "http://www.w3.org/2000/svg";
function pathIn(group, className) {
  const line = document.createElementNS(sg,"path");
  line.setAttribute("class",className);
  group.append(line);
  return line;
}
const edges = relations
  .map(([from,to,role])=>{
    const line=pathIn(get("[data-edges]"),"bs-edge");
    line.setAttribute("data-kind-of",role);
    return {from,to,role,line};
  });
let selected="moat";
let panel="graph";
let projection="space";
let webgl;
let unavailable=false;

function draw() {
  if (panel!=="graph") return;
  const {width,height}=field.getBoundingClientRect();
  if (!width || !height) return;
  const compact=root.clientWidth<=470;
  if (webgl && projection==="space") {
    root.dataset.renderer="webgl";
    webgl.size(width,height,compact);
    webgl.draw();
    return;
  }
  root.dataset.renderer="flat";
  const pos={};
  for(const button of buttons) {
    const id=button.dataset.n;
    const [x,y]=nodes[id][compact?"narrow":"wide"];
    const sizing=button.getBoundingClientRect();
    const halfW=sizing.width/2, halfH=sizing.height/2;
    const px=Math.min(width-halfW-5,Math.max(halfW+5,width*x));
    const py=Math.min(height-halfH-5,Math.max(halfH+5,height*y));
    button.style.left=px+"px";
    button.style.top=py+"px";
    pos[id]={x:px,y:py,halfW,halfH};
  }
  edges.forEach(({from,to,line})=>{
    const a=pos[from],b=pos[to];
    const dx=b.x-a.x,dy=b.y-a.y;
    const trim=p=>Math.min((p.halfW+2)/(Math.abs(dx)||.001),(p.halfH+2)/(Math.abs(dy)||.001));
    const x1=a.x+dx*trim(a),y1=a.y+dy*trim(a);
    const x2=b.x-dx*trim(b),y2=b.y-dy*trim(b);
    const m=(x1+x2)/2;
    line.setAttribute("d","M"+x1+","+y1+" C"+m+","+y1+" "+m+","+y2+" "+x2+","+y2);
    line.classList.toggle("bs-lit",from===selected||to===selected);
  });
}

function select(id, animate = true) {
  selected=id;
  const node=nodes[id];
  get("[data-kind]").textContent=node.kind;
  get("[data-title]").textContent=node.title;
  get("[data-desc]").textContent=node.desc;
  get("[data-fact-label]").textContent=node.key;
  get("[data-fact]").textContent=node.fact;
  setLink(get("[data-source]"), node.url);
  setLink(get("[data-translation]"), node.translation);
  buttons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.n===id)));
  sourceButtons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.sourceNode===id)));
  get("[data-related]").replaceChildren(...node.related.map(related=>{
    const button=document.createElement("button");
    button.type="button";
    button.textContent=nodes[related].label;
    button.addEventListener("click",()=>{
      select(related);
      const target=panel==="graph" ? get('[data-n="'+related+'"]') : get('[data-source-node="'+related+'"]');
      (target||get("[data-panel=graph]")).focus({preventScroll:true});
    });
    return button;
  }));
  draw();
  if (animate && projection==="space" && panel==="graph") webgl?.focus(id);
}
function setLink(link, href) {
  link.hidden = !href;
  if (href) link.href = href;
  else link.removeAttribute("href");
}
for(const button of buttons) button.addEventListener("click",()=>select(button.dataset.n));
for(const button of sourceButtons) button.addEventListener("click",()=>select(button.dataset.sourceNode));
for(const button of tabButtons) button.addEventListener("click",()=>{
  panel=button.dataset.panel;
  tabButtons.forEach(tab=>tab.setAttribute("aria-pressed",String(tab===button)));
  get("[data-graph]").hidden=panel!=="graph";
  get("[data-list]").hidden=panel!=="list";
  get("[data-perspective]").hidden=panel!=="graph";
  draw();
});
for(const button of projectionButtons) button.addEventListener("click",()=>{
  projection=button.dataset.projection;
  updateProjection();
  draw();
  if(projection==="space") webgl?.focus(selected);
});
function showTheme(tone) {
  const light = tone === "light";
  root.dataset.tone = light ? "light" : "dark";
  themeColor.content = light ? "#fbfaf8" : "#000000";
  theme.setAttribute("aria-label", light ? "Chuyển sang giao diện tối" : "Chuyển sang giao diện sáng");
  theme.querySelector("span").textContent = light ? "◑ Tối" : "◐ Sáng";
  draw();
}
try {
  showTheme(localStorage.getItem(themeStorageKey));
} catch {
  showTheme("dark");
}
theme.addEventListener("click", () => {
  showTheme(root.dataset.tone === "dark" ? "light" : "dark");
  try { localStorage.setItem(themeStorageKey, root.dataset.tone); } catch {}
});
window.addEventListener("storage", event => {
  if (event.key === themeStorageKey || event.key === null) showTheme(event.newValue);
});
get("[data-scenario]").addEventListener("click",event=>{
  const expanded=event.currentTarget.getAttribute("aria-expanded")==="false";
  event.currentTarget.setAttribute("aria-expanded",String(expanded));
  get(".bs-scenario").hidden=!expanded;
});
function calculate() {
  const probability=Number(slider.value);
  const npv=45-.8*probability;
  const fund=probability<=25 && npv>0;
  get("[data-percent]").value=probability+"%";
  get("[data-choice]").textContent=fund?"Rót vốn":"Hoãn cam kết vốn";
  get("[data-npv]").textContent = usd.format(npv) + " triệu USD";
  get("[data-why]").textContent=fund?"Xác suất lỗ nằm trong giới hạn.":"Xác suất lỗ vượt giới hạn.";
  get("[data-n=fund]").dataset.leading=String(fund);
  get("[data-n=wait]").dataset.leading=String(!fund);
  draw();
}
slider.addEventListener("input",calculate);
for (const section of root.querySelectorAll("[data-interactive]")) section.hidden = false;
new ResizeObserver(draw).observe(field);
select(selected,false);
calculate();

function updateProjection() {
  const live=projection==="space" && !!webgl;
  for(const button of projectionButtons) {
    button.setAttribute("aria-pressed",String(button.dataset.projection===(live?"space":"flat")));
    if(button.dataset.projection==="space") button.disabled=!webgl;
  }
  const status=get("[data-render-status]");
  status.hidden=!unavailable;
  status.textContent=unavailable?"Đang dùng 2D":"";
}
function fallBack() {
  unavailable=true;
  webgl=null;
  projection="flat";
  updateProjection();
  draw();
}

updateProjection();
if (!window.WebGL2RenderingContext) fallBack();
else Promise.all([import("./vendor/three-r180/three.module.min.js"), import("./decision-scene.js")])
  .then(([three, {createScene}]) => {
    webgl = createScene(three, {
      viewport: get("[data-viewport]"), buttons, edges, select, fallBack,
      getState: () => ({
        active: projection === "space" && panel === "graph",
        light: root.dataset.tone === "light", selected
      })
    });
    updateProjection();
    draw();
  }).catch(fallBack);
