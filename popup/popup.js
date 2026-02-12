import { ProfileManager } from './components/ProfileManager.js';
import { ProfileEditor } from './components/ProfileEditor.js';
import { LearningQueue } from './components/LearningQueue.js';
import { SettingsPanel } from './components/SettingsPanel.js';

document.addEventListener('DOMContentLoaded', async () => {
    // Components
    const profileManager = new ProfileManager(
        document.getElementById('profile-list-container'),
        (profile) => profileEditor.open(profile)
    );

    const profileEditor = new ProfileEditor(
        document.getElementById('profile-form'),
        document.getElementById('profile-editor'),
        () => profileManager.loadProfiles()
    );

    const learningQueue = new LearningQueue(
        document.getElementById('learning-queue-container'),
        document.getElementById('learning-badge')
    );

    const settingsPanel = new SettingsPanel();

    // Initial Load
    await profileManager.loadProfiles();
    await learningQueue.loadQueue();

    // Tab Switching
    const tabs = document.querySelectorAll('.nav-btn');
    const contents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            contents.forEach(c => c.classList.remove('active'));

            tab.classList.add('active');
            const targetId = `tab-${tab.getAttribute('data-tab')}`;
            document.getElementById(targetId).classList.add('active');

            // Refresh data on tab switch
            if (targetId === 'tab-profiles') profileManager.loadProfiles();
            if (targetId === 'tab-learning') learningQueue.loadQueue();
        });
    });

    // Global Actions
    document.getElementById('add-profile-btn').addEventListener('click', () => {
        profileEditor.open();
    });

    document.getElementById('settings-btn').addEventListener('click', () => {
        settingsPanel.openOptions();
    });
});
