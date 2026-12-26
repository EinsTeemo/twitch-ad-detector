chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!sender.tab) return;
  let text = '', color = '#616161';
  if (msg.state === 'AD') {
    text = msg.mode === 'preview' ? 'PRV' : msg.mode === 'embed' ? 'EMB' : 'AD';
    color = msg.mode === 'embed' ? '#ef6c00' : '#d32f2f';
  } else if (msg.state === 'STREAM') {
    text = 'LIVE'; color = '#2e7d32';
  }
  chrome.action.setBadgeText({ text, tabId: sender.tab.id });
  chrome.action.setBadgeBackgroundColor({ color, tabId: sender.tab.id });
});
