const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const babel=require('@babel/core');

test('mobile draft copies captures out of temporary storage and restores them without the original',async()=>{
  const files=new Map([['file:///cache/camera.jpg','photo bytes']]),storage=new Map();
  const uriOf=(...args)=>args.map(value=>typeof value==='string'?value:value.uri).join('/').replace(/\/$/,'');
  class File{constructor(...args){this.uri=uriOf(...args);}get exists(){return files.has(this.uri);}copy(dest){assert.ok(this.exists);files.set(dest.uri,files.get(this.uri));}delete(){files.delete(this.uri);}}
  class Directory{constructor(...args){this.uri=uriOf(...args);}create(){}get exists(){return [...files.keys()].some(key=>key.startsWith(this.uri+'/'));}list(){return [...files.keys()].filter(key=>key.startsWith(this.uri+'/')).map(key=>new File(key));}delete(){for(const file of this.list())file.delete();}}
  const AsyncStorage={getItem:async key=>storage.get(key)||null,setItem:async(key,value)=>storage.set(key,value),removeItem:async key=>storage.delete(key)};
  const code=babel.transformSync(fs.readFileSync(path.join(__dirname,'../src/services/propertyDraftStore.js'),'utf8'),{filename:'propertyDraftStore.js',configFile:false,babelrc:false,plugins:['@babel/plugin-transform-modules-commonjs']}).code;
  const module={exports:{}};
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>name==='./api'?{}:name==='expo-file-system'?{File,Directory,Paths:{document:{uri:'file:///documents'}}}:name==='@react-native-async-storage/async-storage'?AsyncStorage:undefined});
  const {draftStore}=module.exports;
  await draftStore.write('7_7',{draft:{form:{title:'Large compound'},media:[{id:'draft-file-2026-0001',mimeType:'image/jpeg',name:'camera.jpg',file:{uri:'file:///cache/camera.jpg'}}]}});
  files.delete('file:///cache/camera.jpg');
  const recovered=await draftStore.read('7_7');
  assert.equal(recovered.draft.form.title,'Large compound');
  assert.ok(recovered.draft.media[0].file.uri.startsWith('file:///documents/property-drafts/7_7/'));
  assert.ok(files.has(recovered.draft.media[0].file.uri));
  assert.equal(await draftStore.read('8_8'),null);
  await draftStore.clear('7_7');
  assert.equal(await draftStore.read('7_7'),null);
  assert.equal(files.size,0);
});

test('mobile property form uses the same property feature schema and missing web controls',()=>{
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  assert.equal(read('src/data/propertyFeatureSchema.js'),read('../client/src/data/propertyFeatureSchema.js'));
  const screen=read('src/screens/dashboard/AddPropertyScreen.js');
  for(const field of ['amenities','structuredFeatures','is_available','Optional property video','usePropertyDraft'])assert.ok(screen.includes(field),field);
});
