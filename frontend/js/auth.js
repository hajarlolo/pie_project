// Handle Auth Logic

document.addEventListener('DOMContentLoaded', () => {
    
    // login page specific
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        utils.checkGuest(); // Redirect if already logged in
        
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            try {
                const data = await api.login({ email, password });
                utils.setToken(data.token);
                utils.setUser({ name: data.name, role: data.role, email: data.email });
                window.location.href = 'dashboard.html';
            } catch (err) {
                // error handled in api.js via alert
            }
        });
    }

    // register page specific
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        utils.checkGuest();
        
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('name').value;
            const email = document.getElementById('reg-email').value;
            const password = document.getElementById('reg-password').value;
            const role = document.getElementById('role').value;

            try {
                await api.register({ name, email, password, role });
                utils.showToast('Registration successful! Please login.', 'success', 'Success');
                
                // Switch tab to login instead of redirecting
                setTimeout(() => {
                    document.querySelector('.auth-tab[data-target="login-view"]').click();
                    registerForm.reset();
                }, 1500);
            } catch (err) {
                // error handled in api.js
            }
        });
    }
});
