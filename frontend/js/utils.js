// Utility functions for Tadris+ Frontend

const TOKEN_KEY = 'tadris_token';
const USER_KEY = 'tadris_user';

const utils = {
    setToken: (token) => localStorage.setItem(TOKEN_KEY, token),
    getToken: () => localStorage.getItem(TOKEN_KEY),
    removeToken: () => localStorage.removeItem(TOKEN_KEY),
    
    setUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
    getUser: () => {
        const user = localStorage.getItem(USER_KEY);
        return user ? JSON.parse(user) : null;
    },
    removeUser: () => localStorage.removeItem(USER_KEY),

    logout: () => {
        utils.removeToken();
        utils.removeUser();
        window.location.href = 'index.html';
    },

    checkAuth: () => {
        if (!utils.getToken()) {
            window.location.href = 'auth.html';
        }
    },

    checkGuest: () => {
        if (utils.getToken()) {
            window.location.href = 'dashboard.html';
        }
    },

    formatDate: (dateString) => {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateString).toLocaleDateString(undefined, options);
    },

    showToast: (message, type = 'info', title = '') => {
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warning' ? '⚠' : 'ℹ';
        
        toast.innerHTML = `
            <div class="toast-icon">${icon}</div>
            <div class="toast-content">
                ${title ? `<div class="toast-title">${title}</div>` : ''}
                <div class="toast-message">${message}</div>
            </div>
            <div class="toast-close">&times;</div>
        `;

        container.appendChild(toast);

        const removeToast = () => {
            toast.classList.add('fading');
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.remove();
                    if (container.childNodes.length === 0) {
                        container.remove();
                    }
                }
            }, 300);
        };

        toast.querySelector('.toast-close').addEventListener('click', removeToast);
        
        // Auto remove after 5 seconds
        setTimeout(removeToast, 5000);
    }
};
