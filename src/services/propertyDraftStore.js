import api from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Directory, Paths } from 'expo-file-system';

const route='/properties/draft';
const localKey=key=>`property-listing-draft:${key}`;
const folder=key=>{const dir=new Directory(Paths.document,'property-drafts',key.replace(/[^a-zA-Z0-9_-]/g,'_'));dir.create({idempotent:true,intermediates:true});return dir;};
const extension=mime=>({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','video/mp4':'.mp4','video/webm':'.webm','video/quicktime':'.mov'}[mime]||'.bin');
export function keepDraftMedia(key,item) {
  if (!item.file?.uri) return item;
  const dir=folder(key), original=new File(item.file.uri), dest=new File(dir,`${item.id}${extension(item.mimeType)}`);
  if (!dest.exists) original.copy(dest);
  return {...item,file:{...item.file,uri:dest.uri,type:item.mimeType,fileName:item.name}};
}
export const draftStore={
  read:async key=>{const raw=await AsyncStorage.getItem(localKey(key));if(!raw)return null;const record=JSON.parse(raw);if(record.draft?.media)record.draft.media=record.draft.media.map(item=>item.file?.uri&&!new File(item.file.uri).exists?{...item,file:null}:item);return record;},
  write:async(key,value)=>{const media=(value.draft?.media||[]).map(item=>keepDraftMedia(key,item));await AsyncStorage.setItem(localKey(key),JSON.stringify({...value,draft:{...value.draft,media}}));const keep=new Set(media.map(item=>item.file?.uri));const dir=folder(key);for(const file of dir.list()){if(file instanceof File&&!keep.has(file.uri))file.delete();}},
  clear:async key=>{await AsyncStorage.removeItem(localKey(key));const dir=new Directory(Paths.document,'property-drafts',key.replace(/[^a-zA-Z0-9_-]/g,'_'));if(dir.exists)dir.delete();},
  get:async()=> (await api.get(route,{timeout:5000})).data,
  save:async(actor,scope,revision,draft)=> (await api.put(route,{actor,scope,revision,draft},{timeout:10000,suppressRateLimitNotice:true})).data,
  remove:async(actor,scope,revision,submissionKey)=> (await api.delete(route,{data:{actor,scope,revision,submissionKey},timeout:10000})).data,
  upload:async(actor,submissionKey,item,signal)=>{const data=new FormData();data.append('actor',actor);data.append('submission_key',submissionKey);data.append('file',{uri:item.file.uri,type:item.mimeType,name:item.name});return (await api.put(`${route}/media/${encodeURIComponent(item.id)}`,data,{signal,suppressRateLimitNotice:true,headers:{'Content-Type':'multipart/form-data'}})).data;},
  download:async(item,key)=>{const res=await api.get(`${route}/media/${encodeURIComponent(item.id)}`,{responseType:'arraybuffer'});const file=new File(folder(key),`${item.id}${extension(item.mimeType)}`);file.create({overwrite:true});file.write(new Uint8Array(res.data));return {uri:file.uri,type:item.mimeType,fileName:item.name};},
};
