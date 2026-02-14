export class UIInjector {
    constructor() {
        this.fabButton = null;
    }

    injectFAB() {
        if (this.fabButton || document.getElementById('formfill-fab')) return;

        const fab = document.createElement('div');
        fab.id = 'formfill-fab';
        // Force inline styles for visibility backup
        fab.style.cssText = 'position:fixed; bottom:24px; right:24px; z-index:2147483647; display:block !important;';

        fab.innerHTML = `
      <div class="formfill-fab-container" style="display:block !important;">
        <button class="formfill-fab-button" id="formfill-trigger" style="background:#667eea; color:white; padding:12px; border-radius:50%; border:none; box-shadow:0 4px 12px rgba(0,0,0,0.2); cursor:pointer; display:flex; align-items:center; gap:8px;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
            <path d="M17.6569 11.2929L16.2427 12.7071L12 8.46447L7.75736 12.7071L6.34315 11.2929L12 5.63604L17.6569 11.2929Z" fill="white"/>
            <path d="M17.6569 16.9497L16.2427 18.364L12 14.1213L7.75736 18.364L6.34315 16.9497L12 11.2929L17.6569 16.9497Z" fill="white"/>
          </svg>
          <span style="font-weight:bold; font-size: 14px; font-family:sans-serif;">Auto-Fill</span>
        </button>
        <div class="formfill-fab-menu" id="formfill-menu" style="display: none;">
          <button class="formfill-menu-item" data-action="fill">
            Fill Form
          </button>
          <button class="formfill-menu-item" data-action="profiles">
            Open Extension Popup
          </button>
        </div>
      </div>
    `;

        document.body.appendChild(fab);
        console.log('[FormFill] FAB injected into DOM');
        this.fabButton = fab;

        // Add event listeners
        this.attachFABListeners();
    }

    attachFABListeners() {
        const trigger = document.getElementById('formfill-trigger');
        const menu = document.getElementById('formfill-menu');

        trigger.addEventListener('click', (e) => {
            // Direct Action: Fill
            // Or toggle menu? Let's direct fill for now as primary action
            // But the plan says toggle menu.
            // Let's implement toggle.

            e.stopPropagation();
            const isVisible = menu.style.display !== 'none';
            menu.style.display = isVisible ? 'none' : 'block';
        });

        // Close menu when clicking outside
        document.addEventListener('click', (e) => {
            if (!this.fabButton.contains(e.target)) {
                menu.style.display = 'none';
            }
        });

        // Menu items
        const menuItems = document.querySelectorAll('.formfill-menu-item');
        menuItems.forEach(item => {
            item.addEventListener('click', (e) => {
                const action = e.target.getAttribute('data-action');
                this.handleFABAction(action);
                menu.style.display = 'none';
            });
        });
    }

    handleFABAction(action) {
        try {
            switch (action) {
                case 'fill':
                    chrome.runtime.sendMessage({ type: 'TRIGGER_AUTOFILL' });
                    break;
                case 'profiles':
                    chrome.runtime.sendMessage({ type: 'OPEN_PROFILE_SELECTOR' });
                    break;
            }
        } catch (error) {
            console.error('[FormFill] Connection lost:', error);
            if (error.message.includes('Extension context invalidated')) {
                alert('FormFill Extension was updated. Please reload the page to continue.');
            }
        }
    }

    showNotification(message, type = 'success') {
        const existing = document.querySelector('.formfill-notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.className = `formfill-notification formfill-notification-${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        // Force reflow
        void notification.offsetWidth;

        requestAnimationFrame(() => {
            notification.classList.add('formfill-notification-show');
        });

        setTimeout(() => {
            notification.classList.remove('formfill-notification-show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}
