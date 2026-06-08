// AI Planning Dashboard Script

async function apiRequest(endpoint, method = 'GET', body = null) {
    const headers = {};
    if (!(body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    const token = utils.getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const config = { method, headers };
    if (body) {
        config.body = body instanceof FormData ? body : JSON.stringify(body);
    }

    const response = await fetch(`/api${endpoint}`, config);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || data.error || 'API Error');
    }

    return data;
}

// Fetch and display AI planning sessions
async function fetchPlanningSessions() {
    try {
        const sessions = await apiRequest('/ai-planner/sessions');

        const sessionList = document.getElementById('session-list');
        sessionList.innerHTML = '';

        if (!Array.isArray(sessions) || sessions.length === 0) {
            sessionList.innerHTML = '<li class="empty-state">Aucune session trouvée pour le moment.</li>';
            return;
        }

        sessions.forEach(session => {
            const listItem = document.createElement('li');
            const moduleLabel = session.moduleId ? String(session.moduleId) : 'Unknown module';
            const createdAt = session.createdAt ? new Date(session.createdAt).toLocaleString() : 'No date';

            listItem.innerHTML = `
                <div class="session-main">
                    <span class="session-title">Module ${moduleLabel}</span>
                    <span class="session-meta">${createdAt}</span>
                </div>
                <span class="session-status">${session.status || 'pending'}</span>
            `;
            sessionList.appendChild(listItem);
        });
    } catch (error) {
        console.error('Error fetching planning sessions:', error);
    }
}

// Initialize dashboard
window.onload = () => {
    fetchPlanningSessions();
};

// Add event listener for creating a new planning session
document.getElementById('create-session-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const moduleId = document.getElementById('module-id').value;
    const totalHours = document.getElementById('total-hours').value;
    const sessionDuration = document.getElementById('session-duration').value;

    try {
        await apiRequest('/ai-planner/create', 'POST', { moduleId, totalHours, sessionDuration });
        alert('Planning session created successfully!');
        fetchPlanningSessions();
    } catch (error) {
        if (error.message === 'Not authorized as a teacher') {
            alert('This planner is available for teachers only.');
            return;
        }
        console.error('Error creating planning session:', error);
        alert(error.message || 'Failed to create planning session.');
    }
});

// Add event listener for validating a planning session
document.getElementById('validate-session-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const sessionId = document.getElementById('session-id').value;

    try {
        await apiRequest(`/ai-planner/validate/${sessionId}`, 'PUT');
        alert('Planning session validated successfully!');
        fetchPlanningSessions();
    } catch (error) {
        if (error.message === 'Not authorized as a teacher') {
            alert('This planner is available for teachers only.');
            return;
        }
        console.error('Error validating planning session:', error);
        alert(error.message || 'Failed to validate planning session.');
    }
});