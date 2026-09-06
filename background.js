const GREEN = "#1a7f37";
const RED   = "#c62828";
const GREY  = "#6b7280";

const state = new Map();

function format(rate) {
  const r = Math.round(rate * 10) / 10;
  return (Number.isInteger(r) ? r : r.toFixed(1)) + "x";
}

function pick(frames) {
  return [...frames.values()].find(f => f.hasMedia) || null;
}

async function paint(tabId) {
  const frames = state.get(tabId);
  const report = frames && pick(frames);

  try {
    if (!report) {
      await chrome.action.setBadgeText({ tabId, text: "" });
      return;
    }

    const inSync = Math.abs(report.rate - report.target) < 0.01;

    await chrome.action.setBadgeText({ tabId, text: format(report.rate) });
    await chrome.action.setBadgeBackgroundColor({
      tabId,
      color: report.off ? GREY : (inSync ? GREEN : RED)
    });
    await chrome.action.setBadgeTextColor?.({ tabId, color: "#ffffff" });
  } catch (e) {}
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== "vs:report" || !sender.tab) return;

  const tabId = sender.tab.id;
  if (!state.has(tabId)) state.set(tabId, new Map());
  state.get(tabId).set(sender.frameId ?? 0, msg);

  paint(tabId);
});

chrome.tabs.onRemoved.addListener(tabId => state.delete(tabId));

chrome.webNavigation.onCommitted.addListener(details => {
  if (details.frameId === 0) state.delete(details.tabId);
});
