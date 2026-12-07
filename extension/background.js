// Right-click "Check for AI content" on any selected text.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "check-ai",
    title: "Check selected text for AI content",
    contexts: ["selection"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== "check-ai" || !info.selectionText) return;
  await chrome.storage.session.set({ pendingText: info.selectionText });
  chrome.windows.create({
    url: chrome.runtime.getURL("popup.html?from=menu"),
    type: "popup",
    width: 440,
    height: 640,
  });
});
