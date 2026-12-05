const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/screens/dashboard/MyPropertiesScreen.js'),'utf8');
test('mobile pause uses returned state and unlist retains the property card',async()=>{
  let items=[{id:1,is_available:true}],confirmation;const busy={current:false};const calls=[];
  const ctx={actionBusy:busy,setBusyId:()=>{},setItems:fn=>{items=fn(items)},propertyService:{toggleAvailability:async(id,value)=>{calls.push([id,value]);return{success:true,data:{is_available:value}}},unlistProperty:async()=>({success:true,data:{is_available:false}})},Toast:{show(){}},Alert:{alert:(_title,_text,actions)=>{confirmation=actions[1].onPress}},getErrorMessage:e=>e.message,ui:x=>x};
  const functions=vm.runInNewContext(source.slice(source.indexOf('  const updateAvailability ='),source.indexOf("  if (!['landlord', 'agent']"))+'\n({updateAvailability,confirmUnlist})',ctx);
  await functions.updateAvailability(items[0]);assert.equal(items[0].is_available,false);assert.deepEqual(calls,[[1,false]]);await functions.updateAvailability(items[0]);assert.equal(items[0].is_available,true);functions.confirmUnlist(items[0]);await confirmation();assert.equal(items.length,1);assert.equal(items[0].is_available,false);assert.equal(busy.current,false);
  assert.match(source,/ui\("Property Maintenance Assessment"\)/);assert.doesNotMatch(source,/ui\("Damage"\)/);
});
