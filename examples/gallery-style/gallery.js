/* Educational data and input handling; SVG layouts originate in Diagram Design (MIT). */
'use strict';
const $=id=>document.getElementById(id);
const defaults={
  er:{
    title:'School enrollment · ER diagram',
    description:'Each course has one teacher. Each enrollment links one student to one course. The student and course IDs together form the enrollment primary key. Teachers, students and courses may have no related records yet.',
    teacher:{name:'Teacher',fields:[['# teacher_id','int'],['full_name','text'],['email','text · unique'],['department','text'],['active','bool']]},
    course:{name:'Course',fields:[['# course_id','int'],['title','text'],['code','text · unique'],['description','text'],['starts_on','date'],['→ teacher_id','int'],['status','text'],['capacity','int']]},
    student:{name:'Student',fields:[['# student_id','int'],['full_name','text'],['email','text · unique'],['joined_on','date']]},
    enrollment:{name:'Enrollment',fields:[['# → course_id','int'],['# → student_id','int']]},
    leftLabel:'TEACHES',
    rightLabel:'HAS ENTRIES'
  },
  scatter:{
    title:'Practice sessions and scores · Scatter chart',
    description:'Each dot is one student in a fictional class. The horizontal axis shows practice sessions and the vertical axis shows the practice score. More sessions tend to accompany higher scores here, but this does not establish causation.',
    highlight:'EXAMPLE',
    points:[[2,20],[4,28],[4,37],[6,45],[8,51],[8,58],[10,64],[12,69],[12,54],[16,82],[20,93],[18,85]]
  }
};
function str(value,max){
  if(typeof value!=='string'||!value.trim()||[...value].length>max||/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(value))throw Error('Invalid or overlong label (maximum '+max+' characters).');
  return value.trim();
}
function usable(data) {
  if(!data || typeof data!=='object' || Array.isArray(data))throw Error('Expected a JSON object.');
  return data;
}
function fillER(svg, data){
  for(const [id,max] of [['teacher',5],['course',8],['student',4],['enrollment',2]]){
    const item=usable(data[id]);
    if(!Array.isArray(item.fields)||!item.fields.length||item.fields.length>max)throw Error(id+': expected 1 to '+max+' field rows.');
    svg.querySelector('[data-slot="'+id+'-name"]').textContent=str(item.name,26);
    if(id==='course')svg.querySelector('[data-slot="course-kicker"]').textContent='ENTITY · MAIN';
    for(let i=0;i<max;i++){
      const row=item.fields[i], field=svg.querySelector('[data-slot="'+id+'-field'+i+'"]'), type=svg.querySelector('[data-slot="'+id+'-type'+i+'"]');
      if(i>=item.fields.length){field.remove();type.remove();continue;}
      if(!Array.isArray(row)||row.length!==2)throw Error('Each field needs a name and a type.');
      field.textContent=str(row[0],20);type.textContent=str(row[1],20);
      if([...field.textContent+type.textContent].length > (id==='course'?28:22))
        throw Error('Shorten the field and type so the two columns fit.');
    }
  }
  for(const [key,val] of [['WRITES',data.leftLabel],['TAGGED',data.rightLabel]]){
    const label=svg.querySelector('[data-edge="'+key+'"]');
    label.textContent=str(val,12);
    const bg=label.previousElementSibling, cx=Number(label.getAttribute('x'));
    bg.setAttribute('x',cx-39);bg.setAttribute('width',78);
  }
  for(const t of svg.querySelectorAll('text'))if(t.textContent==='Aggregate root')t.textContent='Main entity';
}
function fillScatter(svg,data){
  if(!Array.isArray(data.points)||data.points.length<2||data.points.length>12)throw Error('Provide 2 to 12 pairs: sessions 0–20 and score 0–100.');
  const groups=[...svg.querySelectorAll('[data-point]')];
  const focus=groups.pop();
  const selected=data.points.at(-1);
  const coords=([x,y])=>[80+44*x,420-3.8*y];
  function set(group,row) {
    if(!Array.isArray(row)||row.length!==2||row.some(v=>typeof v!=='number'||!Number.isFinite(v))||row[0]<0||row[0]>20||row[1]<0||row[1]>100)throw Error('Every point must be in the ranges 0–20 sessions and 0–100 score.');
    const [x,y]=coords(row);
    for(const marker of group.querySelectorAll('circle')){marker.setAttribute('cx',x);marker.setAttribute('cy',y);}
    const title=document.createElementNS(svg.namespaceURI,'title');
    title.textContent=row[0]+' sessions, '+row[1]+' percent';
    group.append(title);
    return [x,y];
  }
  groups.forEach((g,i)=>i<data.points.length-1?set(g,data.points[i]):g.remove());
  const [x,y]=set(focus,selected);
  const callout=svg.querySelector('[data-callout]'), label=callout.querySelector('text');
  // Keep the label inside the axes even for a selected point on the outermost edge.
  const bx=Math.max(120,Math.min(910,x-42)), by=y<72?y+25:y-15;
  label.textContent=str(data.highlight,12);label.setAttribute('x',bx);label.setAttribute('y',by);
  for(const p of callout.querySelectorAll('path,line')){
    if(p.localName==='line'){p.setAttribute('x1',x);p.setAttribute('y1',y);p.setAttribute('x2',bx);p.setAttribute('y2',by+4);}
    else p.setAttribute('d','M '+x+','+y+' L '+bx+','+(by+4));
  }
  for(const bg of callout.querySelectorAll('rect')){bg.setAttribute('x',bx-39);bg.setAttribute('y',by-10);bg.setAttribute('width',78);}
  const n=data.points.length, mx=data.points.reduce((a,p)=>a+p[0]/n,0), my=data.points.reduce((a,p)=>a+p[1]/n,0);
  const varX=data.points.reduce((a,p)=>a+(p[0]-mx)**2,0);
  const trend=svg.querySelector('[data-trend]');
  const trendLegend=[...svg.querySelectorAll('text')].find(el=>el.textContent==='Least-squares line');
  if(varX===0) {
    trend.remove();trendLegend.previousElementSibling.remove();trendLegend.remove();
  } else {
    const slope=data.points.reduce((a,p)=>a+(p[0]-mx)*(p[1]-my),0)/varX;
    let x1=Math.min(...data.points.map(p=>p[0])), x2=Math.max(...data.points.map(p=>p[0]));
    if(slope!==0){
      const x0=mx-my/slope,x100=mx+(100-my)/slope;
      x1=Math.max(x1,Math.min(x0,x100));x2=Math.min(x2,Math.max(x0,x100));
    }
    for(const [num,x] of [[1,x1],[2,x2]]){
      const [px,py]=coords([x,my+slope*(x-mx)]);
      trend.setAttribute('x'+num,px);trend.setAttribute('y'+num,py);
    }
  }
}
let visible=null;
function render(){
  try{
    if($('data').value.length>12000)throw Error('Input exceeds the example size limit.');
    const type=$('type').value,data=usable(JSON.parse($('data').value));
    const svg=$(type).content.firstElementChild.cloneNode(true);
    svg.setAttribute("data-edd-style","gallery");
    const name=str(data.title,130), desc=str(data.description,800);
    svg.querySelector('title').textContent=name;
    svg.querySelector('desc').textContent=desc;
    if(type==='er')fillER(svg,data);else fillScatter(svg,data);
    $('data-table').hidden=type!=='scatter';
    if(type==='scatter') $('point-rows').replaceChildren(...data.points.map(row=>{
      const tr=document.createElement('tr');
      for(const value of row){const cell=document.createElement('td');cell.textContent=String(value);tr.append(cell);}
      return tr;
    }));
    $('stage').replaceChildren(svg);$('heading').textContent=name;$('description').textContent=desc;
    visible=svg;$('error').textContent='';
  }catch(e){$('error').textContent=e.message;}
}
function reset(){
  $('data').value=JSON.stringify(defaults[$('type').value],null,2);render();
}
$('type').addEventListener('change',reset);
$('render').addEventListener('click',render);
$('reset').addEventListener('click',reset);
$('fit').addEventListener('click',()=>{
  const on=$('stage').classList.toggle('fit');$('fit').setAttribute('aria-pressed',String(on));$('fit').textContent=on?'Readable width':'Fit to width';
});
$('save').addEventListener('click',()=>{
  if(!visible)return;
  const svg=visible.cloneNode(true), style=document.createElementNS(svg.namespaceURI,'style');
  style.textContent=$('gallery-fonts').textContent;
  const license=document.createElementNS(svg.namespaceURI,'metadata');
  license.textContent=$('license-text').textContent.trim();
  svg.prepend(license,style);
  const source=new XMLSerializer().serializeToString(svg);
  const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'})), link=document.createElement('a');
  link.href=url;link.download='educational-gallery-diagram.svg';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('print').addEventListener('click',()=>window.print());
reset();
