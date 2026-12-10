import * as THREE from 'three';
const $=s=>document.querySelector(s),welcome=$('#welcome'),ar=$('#ar'),cameraContainer=$('#camera'),status=$('#status'),help=$('#scan-help'),motion=$('#motion'),error=$('#error');
let engine=null,anchor=null,texture=null,mesh=null,found=false,userPaused=false,starting=false,session=0;
let movieReady=null;
async function prepareMovie(){if(!movieReady)movieReady=(async()=>{const r=await fetch('./assets/comboio.mp4',{credentials:'omit'});if(!r.ok)throw Error('Animation download failed');motion.src=URL.createObjectURL(await r.blob());motion.load();})().catch(e=>{movieReady=null;throw e;});return movieReady;}
function message(t){status.textContent=t;}
function opaqueMaterial(videoTexture){
 return new THREE.ShaderMaterial({uniforms:{movie:{value:videoTexture}},transparent:false,toneMapped:false,
 vertexShader:'varying vec2 coords; void main(){coords=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform sampler2D movie; varying vec2 coords; void main(){gl_FragColor=vec4(texture2D(movie,coords).rgb,1.0);}'});
}
function cleanup(){session++;starting=false;found=false;motion.pause();if(engine){engine.renderer?.setAnimationLoop(null);try{if(engine.controller&&engine.video?.srcObject)engine.stop();else engine.video?.srcObject?.getTracks().forEach(t=>t.stop());}catch{}engine.renderer?.dispose();}texture?.dispose();mesh?.geometry.dispose();mesh?.material.dispose();engine=null;anchor=null;texture=null;mesh=null;cameraContainer.replaceChildren();ar.hidden=true;welcome.hidden=false;$('#start').disabled=false;$('#pause').textContent='Pausar';}
async function start(){if(starting||engine)return;error.hidden=true;if(!navigator.mediaDevices?.getUserMedia){error.textContent='Abra esta página no Safari ou Chrome do telemóvel e permita o acesso à câmara.';error.hidden=false;return;}starting=true;const id=++session;$('#start').disabled=true;welcome.hidden=true;ar.hidden=false;$('#reticle').hidden=false;help.hidden=false;help.textContent='Aponte para a moldura impressa em A6';message('A preparar a câmara…');userPaused=false;motion.currentTime=0;
try{
 message('A carregar a animação…');await prepareMovie();if(id!==session)return;message('A preparar a câmara…');motion.muted=true;const unlock=motion.play();if(unlock)await unlock;motion.pause();
 const {MindARThree}=await import('./vendor/mindar-image-three.prod.js');if(id!==session)return;
 engine=new MindARThree({container:cameraContainer,imageTargetSrc:'./assets/target.mind',maxTrack:1,uiLoading:'no',uiScanning:'no',uiError:'no',warmupTolerance:4,missTolerance:8,filterMinCF:.001,filterBeta:100});
 engine.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));engine.cssRenderer.domElement.style.pointerEvents='none';
 texture=new THREE.VideoTexture(motion);texture.colorSpace=THREE.NoColorSpace;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
 mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,148/105),opaqueMaterial(texture));mesh.position.z=.002;anchor=engine.addAnchor(0);anchor.group.add(mesh);
 anchor.onTargetFound=()=>{if(id!==session)return;found=true;message('Folha reconhecida');$('#reticle').hidden=true;help.hidden=true;if(!userPaused)motion.play().catch(()=>{userPaused=true;$('#pause').textContent='Continuar';help.hidden=false;help.textContent='Toque em Continuar para reproduzir.';});};
 anchor.onTargetLost=()=>{if(id!==session)return;found=false;motion.pause();message('Enquadre novamente a folha');$('#reticle').hidden=false;help.hidden=false;help.textContent='Mantenha a folha plana, com boa luz e sem reflexos.';};
 await engine.start();if(id!==session)return;starting=false;message(found?'Folha reconhecida':'À procura da folha');engine.renderer.setAnimationLoop(()=>engine?.renderer.render(engine.scene,engine.camera));
}catch(e){if(id!==session)return;const name=e?.name||'';cleanup();error.textContent=name==='NotAllowedError'?'O acesso à câmara não foi permitido. Autorize a câmara nas definições deste site e tente novamente.':name==='NotFoundError'?'Não foi encontrada uma câmara. Abra a experiência num telemóvel.':'Não foi possível iniciar a câmara ou o reconhecimento. Tente no Safari ou Chrome do telemóvel e confirme a ligação à internet.';error.hidden=false;console.error('AR startup failed',name||String(e));}}
$('#start').addEventListener('click',start);$('#close').addEventListener('click',cleanup);
$('#pause').addEventListener('click',()=>{userPaused=!userPaused;if(userPaused)motion.pause();else if(found)motion.play().catch(()=>{});$('#pause').textContent=userPaused?'Continuar':'Pausar';});
$('#restart').addEventListener('click',()=>{motion.currentTime=0;userPaused=false;$('#pause').textContent='Pausar';if(found)motion.play().catch(()=>{});});
const dialog=$('#preview-dialog'),normal=$('#normal-video');$('#preview').addEventListener('click',()=>{dialog.showModal();normal.play().catch(()=>{});});$('#close-preview').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>normal.pause());
document.addEventListener('visibilitychange',()=>{if(document.hidden)motion.pause();else if(found&&!userPaused)motion.play().catch(()=>{});});
window.addEventListener('pagehide',()=>{if(engine)cleanup();});
window.arDiagnostics=()=>({starting,found,userPaused,time:motion.currentTime,duration:motion.duration,hasCamera:!!engine?.video?.srcObject,anchorVisible:anchor?.group.visible,session});
