import * as THREE from 'three';

const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];

// Mobile navigation
const menuButton = $('.menu-toggle');
const nav = $('.nav');
menuButton.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});
$$('.nav a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('open'); menuButton.setAttribute('aria-expanded','false');
}));

// Smooth reveal for content blocks
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, {threshold:.12});
$$('.service-card,.process-row,.principle-grid article,.project-feature,.project-strip').forEach(el => {
  el.classList.add('reveal'); revealObserver.observe(el);
});

// Calculator
const areaInput = $('#area');
const calcTotal = $('#total');
function calculate() {
  const area = Math.min(1000, Math.max(10, Number(areaInput.value) || 10));
  areaInput.value = area;
  const base = Number($('#repair-type').value);
  const multiplier = Number($('#space-type').value);
  const extras = $$('.extra:checked').reduce((sum, item) => sum + Number(item.value), 0);
  const amount = Math.round(area * (base + extras) * multiplier);
  calcTotal.textContent = new Intl.NumberFormat('ru-RU').format(amount) + ' ₽';
}
[areaInput, $('#space-type'), $('#repair-type'), ...$$('.extra')].forEach(el => el.addEventListener('input', calculate));
calculate();

// Demo form: validate, do not pretend to send data
const form = $('#lead-form');
const phone = form.elements.phone;
phone.addEventListener('input', () => {
  let digits = phone.value.replace(/\D/g,'');
  if (digits.startsWith('8')) digits = '7' + digits.slice(1);
  if (digits.startsWith('7')) digits = digits.slice(0,11);
  let formatted = digits;
  if (digits.length > 1) formatted = '+7 (' + digits.slice(1,4);
  if (digits.length >= 4) formatted += ') ' + digits.slice(4,7);
  if (digits.length >= 7) formatted += '-' + digits.slice(7,9);
  if (digits.length >= 9) formatted += '-' + digits.slice(9,11);
  phone.value = formatted;
});
form.addEventListener('submit', e => {
  e.preventDefault();
  const digits = phone.value.replace(/\D/g,'');
  if (digits.length !== 11) { phone.setCustomValidity('Введите корректный номер телефона'); phone.reportValidity(); phone.setCustomValidity(''); return; }
  $('#form-message').textContent = 'Спасибо! Это демонстрационная форма — заявка не отправлена. Подключите CRM или сервер для приёма обращений.';
});

// Cookie preferences
const banner = $('#cookie-banner'), cookieDialog = $('#cookie-dialog');
if (!localStorage.getItem('monolith-cookie-choice')) banner.hidden = false;
$('#cookie-accept').addEventListener('click', () => {
  localStorage.setItem('monolith-cookie-choice', JSON.stringify({necessary:true,analytics:false}));
  banner.hidden = true;
});
$('#cookie-settings').addEventListener('click', () => cookieDialog.showModal());
$('#cookie-save').addEventListener('click', () => {
  localStorage.setItem('monolith-cookie-choice', JSON.stringify({necessary:true,analytics:$('#analytics-cookie').checked}));
  banner.hidden = true;
});
cookieDialog.addEventListener('close', () => { if (!localStorage.getItem('monolith-cookie-choice')) banner.hidden = false; });

// Gallery modal
const galleryItems = [
  ['https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=90','01 / ТИХАЯ ГЕОМЕТРИЯ — ДЕМО-ПРОЕКТ'],
  ['https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=90','02 / МЯГКИЙ МИНИМАЛИЗМ — ДЕМО-ИЗОБРАЖЕНИЕ'],
  ['https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=90','03 / ЧИСТАЯ ФУНКЦИЯ — ДЕМО-ИЗОБРАЖЕНИЕ'],
  ['https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=90','04 / ТАКТИЛЬНЫЙ БАЛАНС — ДЕМО-ИЗОБРАЖЕНИЕ']
];
const gallery = $('#gallery-dialog');
$$('[data-gallery]').forEach(btn => btn.addEventListener('click', () => {
  const [src, caption] = galleryItems[Number(btn.dataset.gallery)];
  $('#gallery-image').src = src; $('#gallery-caption').textContent = caption; gallery.showModal();
}));
$('#gallery-close').addEventListener('click', () => gallery.close());

// Scroll-driven Three.js concrete wall
const canvas = $('#wall-canvas');
const wallSection = $('.wall-section');
let renderer, scene, camera, wall, fragments=[], sand=[], dust=[], crackLines=[];
let wallProgress = 0, targetProgress = 0, frameId;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function createWall() {
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, canvas.clientWidth/canvas.clientHeight, .1, 100);
    camera.position.set(0,0,9.5);
    scene.add(new THREE.AmbientLight(0xb9c0b4, 1.6));
    const key = new THREE.DirectionalLight(0xffead1, 3.2); key.position.set(-3,5,6); scene.add(key);
    const rim = new THREE.PointLight(0x9ca99e, 22, 18); rim.position.set(3,1,4); scene.add(rim);

    const wallGeo = new THREE.BoxGeometry(5.2,3.8,.42,18,14,2);
    const wallMat = new THREE.MeshStandardMaterial({color:0x777a72, roughness:.94, metalness:.02});
    wall = new THREE.Mesh(wallGeo, wallMat); wall.position.set(0,0,0); scene.add(wall);

    // Surface relief: subtle concrete pores and fine aggregate.
    const poreGeo = new THREE.BufferGeometry(), porePositions=[];
    for(let i=0;i<1300;i++){
      porePositions.push((Math.random()-.5)*5.1,(Math.random()-.5)*3.7,.218+Math.random()*.008);
    }
    poreGeo.setAttribute('position',new THREE.Float32BufferAttribute(porePositions,3));
    const pores = new THREE.Points(poreGeo,new THREE.PointsMaterial({color:0x242722,size:.012,transparent:true,opacity:.48}));
    scene.add(pores);

    // Fractured concrete pieces around a central opening.
    const fragmentMat = new THREE.MeshStandardMaterial({color:0x888b81,roughness:1});
    for(let i=0;i<52;i++){
      const w=.12+Math.random()*.34,h=.12+Math.random()*.32,d=.08+Math.random()*.18;
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),fragmentMat.clone());
      const angle=Math.random()*Math.PI*2, radius=.45+Math.random()*1.55;
      mesh.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,.25+Math.random()*.15);
      mesh.rotation.set(Math.random()*2,Math.random()*2,Math.random()*2);
      mesh.userData={home:mesh.position.clone(),rot:mesh.rotation.clone(),seed:Math.random()*10,velocity:new THREE.Vector3((Math.random()-.5)*1.3,(Math.random()-.5)*1.2,Math.random()*.8)};
      fragments.push(mesh);scene.add(mesh);
    }
    // Warm sand grains pour from the fracture opening.
    const sandGeo=new THREE.BufferGeometry(), sandPositions=new Float32Array(1500*3);
    for(let i=0;i<1500;i++){sandPositions[i*3]=(Math.random()-.5)*.8;sandPositions[i*3+1]=(Math.random()-.5)*.2;sandPositions[i*3+2]=.35+Math.random()*.5;}
    sandGeo.setAttribute('position',new THREE.BufferAttribute(sandPositions,3));
    const sandPoints=new THREE.Points(sandGeo,new THREE.PointsMaterial({color:0xc2a77d,size:.025,transparent:true,opacity:.9}));
    sandPoints.userData.original=sandPositions.slice();sand.push(sandPoints);scene.add(sandPoints);
    const dustGeo=new THREE.BufferGeometry(), dustPos=[];
    for(let i=0;i<700;i++)dustPos.push((Math.random()-.5)*5,(Math.random()-.5)*3.6,.5+Math.random());
    dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dustPos,3));
    const dustPoints=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xc9c9b9,size:.018,transparent:true,opacity:.35}));
    dust.push(dustPoints);scene.add(dustPoints);

    // Broken aperture: dark recess and warm finished interior behind the concrete.
    const recess=new THREE.Mesh(new THREE.PlaneGeometry(2.25,1.8),new THREE.MeshStandardMaterial({color:0x252a25,roughness:.7}));
    recess.position.set(0,0,-.27);scene.add(recess);
    const inner=new THREE.Mesh(new THREE.PlaneGeometry(1.95,1.5),new THREE.MeshStandardMaterial({color:0x9c9e8d,roughness:.8,emissive:0x22251e}));
    inner.position.set(0,0,-.24);scene.add(inner);

    // Thin crack lines become visible as the wall opens.
    const crackMat=new THREE.LineBasicMaterial({color:0x22251f,transparent:true,opacity:.85});
    for(let j=0;j<12;j++){
      const pts=[];let x=(Math.random()-.5)*2.1,y=(Math.random()-.5)*1.6;
      pts.push(new THREE.Vector3(x,y,.23));
      for(let k=0;k<5;k++){x+=(Math.random()-.5)*.38;y+=(Math.random()-.5)*.34;pts.push(new THREE.Vector3(x,y,.23));}
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),crackMat.clone());crackLines.push(line);scene.add(line);
    }
    window.addEventListener('resize',resizeWall);
    animate();
  } catch(err) {
    console.warn('3D-сцена недоступна, используется статичный фон.',err);
    canvas.style.background='radial-gradient(ellipse,#777b70,#242724 70%)';
  }
}
function resizeWall(){
  if(!renderer||!camera)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.z=w<600?11:9.5;camera.updateProjectionMatrix();
}
function updateScroll(){
  const rect=wallSection.getBoundingClientRect();
  const distance=wallSection.offsetHeight-window.innerHeight;
  targetProgress=THREE.MathUtils.clamp(-rect.top/Math.max(1,distance),0,1);
  $('.wall-progress span').style.width=(targetProgress*100)+'%';
}
window.addEventListener('scroll',updateScroll,{passive:true});updateScroll();

function animate(){
  frameId=requestAnimationFrame(animate);
  if(!renderer||!scene)return;
  wallProgress += (targetProgress-wallProgress)*(reducedMotion?1:.055);
  const p=wallProgress;
  if(wall){
    wall.rotation.y=Math.sin(p*Math.PI)*.06;
    wall.position.y=-p*.08;
    wall.scale.set(1-p*.10,1-p*.06,1);
    wall.material.color.setRGB(.47-p*.13,.48-p*.13,.44-p*.12);
  }
  fragments.forEach((m,i)=>{
    const t=THREE.MathUtils.smoothstep(p,.12+(i%7)*.025,.78);
    const home=m.userData.home, v=m.userData.velocity;
    const radial=new THREE.Vector3(home.x,home.y,0).normalize();
    m.position.set(home.x+radial.x*t*.95+v.x*t*.7,home.y+radial.y*t*.75+v.y*t*.7-t*t*.45,home.z+t*(.4+v.z));
    m.rotation.set(m.userData.rot.x+t*(i%3),m.userData.rot.y+t*1.8,m.userData.rot.z+t*2.2);
    m.scale.setScalar(Math.max(.01,1-t*.35));
  });
  const stage=$('#wall-stage');
  const stageIndex=Math.min(6,Math.floor(Math.max(0,p-.2)*8));
  const names=['ДЕМОНТАЖ И ПОДГОТОВКА','ЧЕРНОВАЯ ОТДЕЛКА','ЭЛЕКТРОМОНТАЖ','ШТУКАТУРКА','СТЯЖКА ПОЛА','ЧИСТОВАЯ ОТДЕЛКА','СДАЧА ОБЪЕКТА'];
  const prices=['ОТ 1 500 ₽ / М²','ОТ 4 500 ₽ / М²','ОТ 1 800 ₽ / М²','ОТ 1 200 ₽ / М²','ОТ 900 ₽ / М²','ОТ 3 500 ₽ / М²','ФИНАЛЬНЫЙ КОНТРОЛЬ'];
  const show=p>.23;
  stage.style.opacity=show?String(Math.min(1,(p-.23)*7)):0;
  stage.querySelector('span').textContent=String(stageIndex+1).padStart(2,'0');
  stage.querySelector('strong').textContent=names[stageIndex];
  stage.querySelector('small').textContent=prices[stageIndex];
  if(sand[0]){
    const arr=sand[0].geometry.attributes.position.array;
    for(let i=0;i<arr.length/3;i++){
      const base=i*3, seed=i*.037;
      arr[base]=Math.sin(seed+performance.now()*.0006)*.7;
      arr[base+1]=-.2-((performance.now()*.0015+i*.019)%2.4)*p;
      arr[base+2]=.35+Math.cos(seed)*.2;
    }
    sand[0].geometry.attributes.position.needsUpdate=true;
    sand[0].material.opacity=p>.18?Math.min(.9,(p-.18)*2):0;
  }
  dust.forEach(d=>{d.material.opacity=p>.12?.3:0;d.rotation.z=Math.sin(performance.now()*.00015)*.025;});
  crackLines.forEach((l,i)=>{l.material.opacity=p>.08?Math.min(.9,(p-.08)*2.2):0;});
  camera.position.x=Math.sin(p*Math.PI)*.12;
  camera.lookAt(0,0,0);
  renderer.render(scene,camera);
}
createWall();
