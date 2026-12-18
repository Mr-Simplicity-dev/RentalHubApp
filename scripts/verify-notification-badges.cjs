const assert=require('node:assert/strict');
const fs=require('fs');const vm=require('vm');const {transformSync}=require('@babel/core');
const code=transformSync(fs.readFileSync('src/services/appBadgeService.js','utf8'),{configFile:false,babelrc:false,plugins:['@babel/plugin-transform-modules-commonjs']}).code;
const calls=[];let enabled=true,permission=true,result={data:{total:7,unread_notifications:5,unread_messages:2}};
const notifications={AndroidImportance:{LOW:2},getPermissionsAsync:async()=>({granted:permission}),setNotificationChannelAsync:async(id,data)=>calls.push(['channel',id,data]),scheduleNotificationAsync:async data=>calls.push(['summary',data]),dismissNotificationAsync:async id=>calls.push(['dismiss',id]),setBadgeCountAsync:async n=>{calls.push(['badge',n]);return false;}};
const platform={OS:'android'};
const moduleObject={exports:{}};
vm.runInNewContext(code,{module:moduleObject,exports:moduleObject.exports,require:name=>{if(name.includes('interfaceRuntime'))return require('../src/i18n/interfaceRuntime.cjs');if(name.includes('useInterfaceLanguage'))return {__esModule:true,default:()=>{}};
 if(name==='react-native')return {Platform:platform};if(name==='expo-notifications')return notifications;
 if(name==='./appSettingsService')return {getAppSettings:async()=>({notificationBadges:enabled}),subscribeAppSettings:()=>()=>{}};
 if(name==='./mobileDiagnosticsService')return {trackMobileEvent:()=>{}};
 if(name==='./notificationService')return {notificationService:{getUnreadActivity:async()=>result,getUnreadCount:async()=>{throw Error('offline');}}};
 if(name==='./messageService')return {messageService:{getUnreadCount:async()=>{throw Error('offline');}}};
 throw Error(name);
}});
(async()=>{
 const api=moduleObject.exports;
 let changes=0;const unsubscribe=api.subscribeUnreadActivity(()=>changes++);
 await api.syncAppIconBadge('login');
 // No combined total on the app icon and no Android unread summary;
 // any legacy summary is dismissed and the icon badge cleared to 0.
 assert.ok(!calls.some(x=>x[0]==='summary'));assert.ok(!calls.some(x=>x[0]==='channel'));
 assert.ok(calls.some(x=>x[0]==='dismiss'&&x[1]==='rentalhub-unread-summary'));
 assert.equal(calls.at(-1)[1],0);
 assert.equal(api.getUnreadActivitySnapshot().unreadMessages,2);
 assert.equal(api.getUnreadActivitySnapshot().unreadNotifications,5);
 assert.equal(api.getUnreadActivitySnapshot().total,7);
 calls.length=0;await api.setAppIconBadgeCount(3);assert.ok(!calls.some(x=>x[0]==='summary'));assert.equal(calls.at(-1)[1],0);
 calls.length=0;enabled=false;await api.syncAppIconBadge();assert.ok(!calls.some(x=>x[0]==='summary'));assert.equal(calls.at(-1)[1],0);
 assert.equal(api.getUnreadActivitySnapshot().unreadMessages,2);assert.equal(api.getUnreadActivitySnapshot().total,7);
 result={data:{total:5,unread_notifications:5,unread_messages:0}};await api.syncAppIconBadge('message_read');assert.equal(api.getUnreadActivitySnapshot().unreadMessages,0);
 enabled=true;permission=false;calls.length=0;await api.setAppIconBadgeCount(9);assert.ok(!calls.some(x=>x[0]==='summary'));
 permission=true;let resolve;result=new Promise(r=>{resolve=r;});const pending=api.syncAppIconBadge();await new Promise(r=>setImmediate(r));await api.resetBadgeSession();calls.length=0;resolve({data:{total:99}});assert.equal((await pending).stale,true);assert.equal(calls.length,0);
 assert.equal(api.getUnreadActivitySnapshot().total,0);assert.ok(changes>=4);unsubscribe();
 result={data:{}};await assert.rejects(api.syncAppIconBadge(),/Unavailable|unavailable/);
 platform.OS='ios';calls.length=0;await api.setAppIconBadgeCount(4);assert.equal(calls.length,1);assert.equal(calls[0][1],0);
 const source=fs.readFileSync('src/screens/admin/SuperAdminDashboardScreen.js','utf8');assert.ok(source.includes('navigation.setOptions({ headerRight:'));assert.ok(!source.includes('headerRight={('));
 // Super-admin bell is notifications-only, never the combined total.
 assert.ok(source.includes('unreadNotifications: unreadCount'));assert.ok(!source.includes('total: unreadCount'));
 const nav=fs.readFileSync('src/navigation/AppNavigator.js','utf8');
 // Envelope (mail) tab badge is messages-only, never the combined total,
 // and the Messages icon is an envelope, not chat bubbles.
 assert.ok(nav.includes("iconName = focused ? 'mail' : 'mail-outline'"),'Messages tab must use the envelope icon');
 assert.ok(/tabBarBadge:\s*unreadMessages\s*>\s*0/.test(nav),'Messages badge must be unreadMessages only');
 assert.ok(!/tabBarBadge:[^}]*\btotal\b/.test(nav),'Messages badge must never use the combined total');
 assert.ok(!nav.includes('chatbubbles'),'chatbubbles icon must not return');
 console.log('Notification checks passed: no app-icon badge/Android summary, separate bell/envelope counts, badge preference, account-switch races, offline preservation, iOS clear and notifications-only super-admin bell.');
})().catch(error=>{console.error(error);process.exitCode=1;});
