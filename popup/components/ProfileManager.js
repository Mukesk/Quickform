import { StorageManager } from '../../background/storage.js';

export class ProfileManager {
    constructor(displayContainer, editCallback) {
        this.container = displayContainer;
        this.storage = new StorageManager();
        this.editCallback = editCallback;
    }

    async loadProfiles() {
        this.container.innerHTML = '<div class="profile-card">Loading...</div>';

        try {
            const settings = await this.storage.getSettings() || {};
            const activeId = settings.activeProfileId;
            const profiles = await this.storage.getAllProfiles();

            this.renderProfiles(profiles, activeId);
        } catch (err) {
            console.error('Failed to load profiles', err);
            this.container.innerHTML = '<div class="error">Failed to load profiles</div>';
        }
    }

    renderProfiles(profiles, activeId) {
        this.container.innerHTML = '';

        if (profiles.length === 0) {
            this.container.innerHTML = `
        <div class="empty-state">
          <p>No profiles found</p>
          <small>Create your first profile to get started</small>
        </div>
      `;
            return;
        }

        profiles.forEach(profile => {
            const card = document.createElement('div');
            card.className = `profile-card ${profile.id === activeId ? 'active' : ''}`;
            card.onclick = () => this.setActiveProfile(profile.id);

            const info = document.createElement('div');
            info.className = 'profile-info';
            info.innerHTML = `
        <h3>${profile.name}</h3>
        <p>${profile.data.fullName || profile.id}</p>
        <p>${profile.data.email || ''}</p>
      `;

            const actions = document.createElement('div');
            actions.className = 'profile-actions';

            const editBtn = document.createElement('button');
            editBtn.className = 'icon-btn';
            editBtn.innerHTML = '✎';
            editBtn.title = 'Edit';
            editBtn.onclick = (e) => {
                e.stopPropagation();
                this.editCallback(profile);
            };

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'icon-btn';
            deleteBtn.innerHTML = '🗑️';
            deleteBtn.title = 'Delete';
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                this.deleteProfile(profile.id);
            };

            actions.appendChild(editBtn);
            actions.appendChild(deleteBtn);

            card.appendChild(info);
            card.appendChild(actions);
            this.container.appendChild(card);
        });
    }

    async setActiveProfile(id) {
        const settings = await this.storage.getSettings() || {};
        settings.activeProfileId = id;
        await this.storage.saveSettings(settings);
        this.loadProfiles(); // Refresh UI
    }

    async deleteProfile(id) {
        if (confirm('Are you sure you want to delete this profile?')) {
            await this.storage.deleteProfile(id);
            this.loadProfiles();
        }
    }
}
