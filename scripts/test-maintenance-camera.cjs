const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/components/properties/DamageReportCapture.js'),'utf8');
const code=source.slice(source.indexOf('  const capturePhoto = async'),source.indexOf('  const analyzeExistingPhoto = async'));
function setup({granted=true,shot={uri:'file:///test-capture.jpg'}}={}){
  const events=[],cameraBusy={current:false},cameraGeneration={current:0};let requests=0;
  const ctx={cameraBusy,cameraGeneration,analyzing:false,saving:false,cameraReady:true,cameraRef:{current:{takePictureAsync:async()=>shot}},getPermission:async()=>({granted:false}),requestPermission:async()=>{requests++;return{granted};},setOpeningCamera:x=>events.push(['opening',x]),setCameraError:x=>events.push(['error',x]),setCameraAttempt:()=>{},setStage:x=>events.push(['stage',x]),setPhoto:x=>events.push(['photo',x]),setCameraMounted:x=>events.push(['mounted',x]),setCameraReady:()=>{},setAiResult:()=>{},analyzeExistingPhoto:async x=>events.push(['analysis',x]),getErrorMessage:(e,fallback)=>e.message||fallback,ui:x=>x,setTimeout,clearTimeout,photo:null};
  return{...vm.runInNewContext(code+'\n({capturePhoto,takeAssessmentPhoto,cancelCamera,restartCamera})',ctx),events,cameraBusy,cameraGeneration,get requests(){return requests;}};
}
test('maintenance camera requests permission, reports denial, and never silently ignores a press',async()=>{const denied=setup({granted:false});await denied.capturePhoto();assert.equal(denied.requests,1);assert.ok(denied.events.some(x=>x[0]==='error'&&/permission/i.test(x[1])));assert.ok(!denied.events.some(x=>x[0]==='stage'&&x[1]==='camera'));assert.equal(denied.cameraBusy.current,false);});
test('duplicate open presses are ignored and a live captured photo is passed to analysis once',async()=>{const camera=setup();await Promise.all([camera.capturePhoto(),camera.capturePhoto()]);assert.equal(camera.requests,1);assert.ok(camera.events.some(x=>x[0]==='stage'&&x[1]==='camera'));await Promise.all([camera.takeAssessmentPhoto(),camera.takeAssessmentPhoto()]);assert.equal(camera.events.filter(x=>x[0]==='analysis').length,1);assert.equal(camera.events.find(x=>x[0]==='analysis')[1].uri,'file:///test-capture.jpg');assert.ok(camera.events.some(x=>x[0]==='stage'&&x[1]==='review'));});
test('failed capture reports an error and releases the busy guard',async()=>{const camera=setup({shot:null});await camera.capturePhoto();await camera.takeAssessmentPhoto();assert.ok(camera.events.some(x=>x[0]==='error'&&/capture/i.test(x[1])));assert.equal(camera.cameraBusy.current,false);assert.equal(camera.events.filter(x=>x[0]==='analysis').length,0);});
