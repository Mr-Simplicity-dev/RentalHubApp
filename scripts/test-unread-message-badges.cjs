const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const read = file => fs.readFileSync(file,'utf8');
test('mobile bell, bottom Messages tab, and dashboard cards use the shared unread count', () => {
  assert.match(read('src/components/common/NotificationBell.js'), /total: unreadCount.*useUnreadActivity/);
  assert.match(read('src/navigation/AppNavigator.js'), /name="Messages".*tabBarBadge: unreadMessages > 0/);
  assert.match(read('src/screens/dashboard/DashboardScreen.js'), /value=\{unreadMessages\}/);
  assert.match(read('src/screens/admin/SuperAdminDashboardScreen.js'), /total: unreadCount.*useUnreadActivity/);
  assert.match(read('src/screens/dashboard/NotificationsScreen.js'), /unreadMessages > 0[\s\S]*screen:'Messages'/);
});
test('a hidden or sleeping message screen cannot automatically mark a message read', () => {
  const source = read('src/screens/messages/MessagesScreen.js');
  assert.match(source,/navigation.isFocused\(\) && AppState.currentState === 'active'/);
  assert.match(source,/mark_read: false[\s\S]*if \(!isActuallyViewingMessages\(\)\) return;[\s\S]*markConversationAsRead/);
  assert.match(source,/if \(!mine && isActuallyViewingMessages\(\)\)/);
});
