// Debug script to check storage state
chrome.storage.local.get(null, (items) => {
    console.log('ALL STORAGE ITEMS:', items);
    console.log('Profiles:', items.profile_list);
    console.log('Settings:', items.settings);
    console.log('Learning Queue:', items.learningQueue);
});
