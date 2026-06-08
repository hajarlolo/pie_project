// ----------------------------------------------------
// TADRIS+ DASHBOARD LOGIC (MODERN & ROBUST)
// ----------------------------------------------------

let state = {
    user: null,
    subjects: [],
    tasks: [],
    exams: [],
    resources: [],
    recommendations: null,
    taskFilter: 'all',
    students: [],
    schoolDashboard: null,
    schoolTeachers: [],
    schoolStudents: [],
    filieres: [],
    groups: [],
    modules: [],
    assignments: [],
    teacherGroups: [],
    studentLessons: [],
    teacherHistory: [],
    studentHomework: [],
    teacherHomework: [],
    studentExams: [],
    teacherExams: [],
    studentProfile: null
};

// --- NAVIGATION ---

window.switchSection = function(sectionId) {
    // Hide all
    document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('#sidebar-menu li').forEach(li => li.classList.remove('active'));
    
    // Show target
    const targetSection = document.getElementById(sectionId);
    if (targetSection) targetSection.classList.add('active');
    
    // UI highlight
    const targetMenu = document.querySelector(`#sidebar-menu li[data-target="${sectionId}"]`);
    if (targetMenu) targetMenu.classList.add('active');

    // Hook: AI planner sessions
    if (sectionId === 'sec-ai-planner') {
        if (typeof window.fetchPlanningSessions === 'function') {
            window.fetchPlanningSessions();
        }
    }

    // Hook: planner history table
    if (sectionId === 'sec-planner-history') {
        if (typeof window.renderPlannerHistoryTable === 'function') {
            window.renderPlannerHistoryTable();
        }
    }

    // Hook: hierarchy re-render
    if (sectionId === 'sec-school-hierarchy') {
        renderHierarchy();
    }

    // Hook: full-page hierarchy tables
    if (sectionId === 'sec-filieres-full' || sectionId === 'sec-modules-full' || sectionId === 'sec-groups-full') {
        renderHierarchyTables();
    }

    // Hook: faculty assignments
    if (sectionId === 'sec-faculty-assignments-full') {
        renderAssignmentsTable();
    }
};
window.switchSection = switchSection;

document.addEventListener('DOMContentLoaded', () => {
    // 1. Check Authentication
    utils.checkAuth();
    state.user = utils.getUser();
    
    // Safety check
    if (!state.user) return;

    // 2. Initialize UI
    try {
        initNavbar();
        initSidebar();
        initMobileSidebar();
        attachGlobalListeners();
        
        // 3. Load Initial Data
        refreshDashboardData();
    } catch (err) {
        console.error("Initialization Error:", err);
    }
});

// --- UI INIT ---

function initNavbar() {
    const safeSetText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text || '';
    };

    const userName = typeof state.user?.name === 'string' ? state.user.name : '';
    const userRole = typeof state.user?.role === 'string' ? state.user.role : '';

    safeSetText('nav-avatar', userName ? userName.charAt(0).toUpperCase() : 'U');
    safeSetText('nav-name', userName);
    safeSetText('nav-role', userRole);

    // Profile section
    safeSetText('prof-avatar', userName ? userName.charAt(0).toUpperCase() : 'U');
    safeSetText('prof-name', userName);
    safeSetText('prof-email', state.user?.email || '');
    safeSetText('prof-role', userRole);
    safeSetText('prof-id', state.user?._id || state.user?.id || '');

    // Logout buttons
    ['logout-btn', 'prof-logout'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.onclick = (e) => {
            e.preventDefault();
            utils.logout();
        };
    });

    const welcomeNameEl = document.getElementById('welcome-name');
    if (welcomeNameEl) welcomeNameEl.textContent = state.user.name || 'User';
}

function initMobileSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const toggle = document.getElementById('sidebar-toggle');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar || !toggle || !backdrop) return;

    const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

    const closeSidebar = () => {
        sidebar.classList.remove('open');
        backdrop.classList.remove('visible');
        backdrop.setAttribute('aria-hidden', 'true');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
    };

    const openSidebar = () => {
        if (!isMobile()) return;
        sidebar.classList.add('open');
        backdrop.classList.add('visible');
        backdrop.setAttribute('aria-hidden', 'false');
        toggle.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
    };

    toggle.addEventListener('click', () => {
        if (sidebar.classList.contains('open')) closeSidebar();
        else openSidebar();
    });

    backdrop.addEventListener('click', closeSidebar);

    window.addEventListener('resize', () => {
        if (!isMobile()) closeSidebar();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSidebar();
    });

    window.closeMobileSidebar = closeSidebar;
}

function initSidebar() {
    const menuUl = document.getElementById('sidebar-menu');
    if (!menuUl) return;
    menuUl.innerHTML = ''; 

    const studentMenu = [
        { id: 'sec-dashboard', label: 'Dashboard Overview' },
        { id: 'sec-tasks', label: 'Assigned Homework' },
        { id: 'sec-subjects', label: 'My Subjects' },
        { id: 'sec-exams', label: 'Upcoming Exams' },
        { id: 'sec-resources', label: 'Learning Resources' },
        { id: 'sec-general-assistant', label: '🤖 AI Assistant' },
        { id: 'sec-profile', label: 'Profile Settings' }
    ];

    const teacherMenu = [
        { id: 'sec-dashboard', label: 'Dashboard Overview' },
        { id: 'sec-give-assignment', label: 'Give Assignment' },
        { id: 'sec-schedule-exam', label: 'Schedule Exam' },
        { id: 'sec-publish-lesson', label: 'Publish Lesson' },
        { id: 'sec-ai-planner', label: 'AI Planner' },
        { id: 'sec-teacher-groups', label: 'My Groups' },
        { id: 'sec-general-assistant', label: '🤖 AI Assistant' },
        { id: 'sec-profile', label: 'Profile Settings' }
    ];

    const schoolMenu = [
        { id: 'sec-school-dashboard', label: 'Admin Dashboard' },
        { id: 'sec-school-teachers', label: 'Manage Teachers' },
        { id: 'sec-school-hierarchy', label: 'Academic Hierarchy' },
        { id: 'sec-school-students', label: 'Manage Students' },
        { id: 'sec-profile', label: 'Admin Profile' }
    ];

    let activeMenu = studentMenu;
    if (state.user.role === 'teacher') activeMenu = teacherMenu;
    else if (state.user.role === 'school') activeMenu = schoolMenu;

    activeMenu.forEach((item, index) => {
        const li = document.createElement('li');
        li.textContent = item.label;
        li.dataset.target = item.id;
        li.addEventListener('click', () => {
            switchSection(item.id);
            if (typeof window.closeMobileSidebar === 'function') {
                window.closeMobileSidebar();
            }
        });
        if (index === 0) {
            li.classList.add('active');
            // We'll switchSection at the end of initSidebar to avoid premature calls
        }
        menuUl.appendChild(li);
    });

    // Handle teacher/student specific panels
    const togglePanel = (id, show) => {
        const el = document.getElementById(id);
        if (el) show ? el.classList.remove('hidden') : el.classList.add('hidden');
    };

    if (state.user.role === 'teacher') {
        togglePanel('teacher-upload-panel', true);
        togglePanel('quick-actions', false);
    } else if (state.user.role === 'student') {
        togglePanel('quick-actions', true);
    }

    // Initial section activation
    if (activeMenu.length > 0) {
        switchSection(activeMenu[0].id);
    }
}

// --- DATA FETCHING ---

async function refreshDashboardData() {
    showLoader(true);
    try {
        if (state.user.role === 'school') {
            await Promise.all([
                api.getProfile().then(res => { state.profile = res; renderUserProfile(); }),
                api.getSchoolDashboard().then(res => { state.schoolDashboard = res; renderSchoolDashboard(); }),
                api.getFilieres().then(res => { state.filieres = res || []; console.log('Filieres loaded:', res); }),
                api.getGroups().then(res => { state.groups = res || []; console.log('Groups loaded:', res); }),
                api.getModules().then(res => { state.modules = res || []; console.log('Modules loaded:', res); }),
                api.getAssignments().then(res => { state.assignments = res || []; console.log('Assignments loaded:', res); }),
                api.getSchoolTeachers().then(res => { state.schoolTeachers = res; }),
                api.getSchoolStudents().then(res => { state.schoolStudents = res; })
            ]);
            // Render users after groups are loaded to ensure group names can be looked up
            renderSchoolUsers('teacher');
            renderSchoolUsers('student');
            renderHierarchy();
            return;
        }

        const promises = [
            api.getProfile().then(res => { state.profile = res; renderUserProfile(); }),
            api.getSubjects().then(res => { state.subjects = res; renderSubjects(); }),
            api.getTasks().then(res => { state.tasks = res; renderTasks(); }),
            api.getExams().then(res => { state.exams = res; renderPersonalExams(); }),
            api.getResources().then(res => { state.resources = res.data || res; renderResources(); }),
            
        ];

        if (state.user.role === 'student') {
            promises.push(api.getRecommendations().then(res => { state.recommendations = res; renderRecommendations(); }));
            promises.push(api.getStudentLessons().then(res => { state.studentLessons = res; renderLearningResources(); }));
            promises.push(api.getStudentHomework().then(res => { state.studentHomework = res; renderTasks(); }));
            promises.push(api.getStudentExams().then(res => { state.studentExams = res; renderStudentExams(); }));
            promises.push(api.getStudentProfile().then(res => { state.studentProfile = res; renderStudentProfile(); renderSubjects(); }));
        } else if (state.user.role === 'teacher') {
            promises.push(api.getStudents().then(res => { state.students = res; renderStudents(); renderAnalytics(); }));
            promises.push(api.getTeacherGroups().then(res => { state.teacherGroups = res; renderTeacherGroups(); }));
            promises.push(api.getTeacherHistory().then(res => { state.teacherHistory = res; renderTeacherHistory(); }));
            promises.push(api.getTeacherHomeworkHistory().then(res => { state.teacherHomework = res; renderTeacherHomework(); }));
            promises.push(api.getTeacherExamHistory().then(res => { state.teacherExams = res; renderTeacherExams(); }));
        }

        await Promise.all(promises);
        
        // Final UI adjustments based on role
        if (state.user.role === 'student') {
            const addSubCont = document.getElementById('student-subject-add-container');
            if (addSubCont) addSubCont.classList.add('hidden');
        } else if (state.user.role === 'teacher') {
            const upPanel = document.getElementById('teacher-upload-panel');
            if (upPanel) upPanel.classList.remove('hidden');
        }

        renderDashboardStats();
    } catch (err) {
        console.error("Data Refresh Error:", err);
    } finally {
        showLoader(false);
    }
}

window.toggleResourceType = function(type) {
    const linkDiv = document.getElementById('input-resource-link');
    const fileDiv = document.getElementById('input-resource-file');
    if (type === 'link') {
        linkDiv.classList.remove('hidden');
        fileDiv.classList.add('hidden');
    } else {
        linkDiv.classList.add('hidden');
        fileDiv.classList.remove('hidden');
    }
};

function renderTeacherGroups() {
    const list = document.getElementById('list-teacher-groups');
    const pubGroupSelect = document.getElementById('pub-lesson-group');
    const hwGroupSelect = document.getElementById('hw-group');
    const examGroupSelect = document.getElementById('exam-group');
    const plannerModSelect = document.getElementById('planner-module-id');
    
    if (list) list.innerHTML = '';
    if (pubGroupSelect) pubGroupSelect.innerHTML = '<option value="" disabled selected>Select Group</option>';
    if (hwGroupSelect) hwGroupSelect.innerHTML = '<option value="" disabled selected>Select Group</option>';
    if (examGroupSelect) examGroupSelect.innerHTML = '<option value="" disabled selected>Select Group</option>';
    if (plannerModSelect) plannerModSelect.innerHTML = '<option value="" disabled selected>Select Module</option>';

    if (state.teacherGroups.length === 0) {
        if (list) {
            list.innerHTML = '<tr class="empty-row"><td colspan="3" style="text-align:center; color:var(--text-muted); padding:2rem;">No groups assigned yet.</td></tr>';
        }
        return;
    }

    const uniqueModules = new Map();

    state.teacherGroups.forEach(item => {
        const { group, modules } = item;
        const moduleNames = modules.map(m => m.name).join(', ');
        
        modules.forEach(m => {
            if (!uniqueModules.has(m._id)) uniqueModules.set(m._id, m.name);
        });

        if (list) {
            const row = document.createElement('tr');
            row.style.cursor = 'pointer';
            row.onclick = () => openGroupDetail(group._id);
            row.innerHTML = `
                <td><strong>${group.name}</strong></td>
                <td style="color:var(--text-muted);">${moduleNames || '—'}</td>
                <td>
                    <button class="btn btn-outline btn-small" onclick="event.stopPropagation(); openGroupDetail('${group._id}')">View Details</button>
                </td>
            `;
            list.appendChild(row);
        }
        
        if (pubGroupSelect) pubGroupSelect.innerHTML += `<option value="${group._id}">${group.name}</option>`;
        if (hwGroupSelect) hwGroupSelect.innerHTML += `<option value="${group._id}">${group.name}</option>`;
        if (examGroupSelect) examGroupSelect.innerHTML += `<option value="${group._id}">${group.name}</option>`;
    });

    if (plannerModSelect) {
        uniqueModules.forEach((name, id) => {
            plannerModSelect.innerHTML += `<option value="${id}">${name}</option>`;
        });
    }

    // Dynamic Module Selection for Lessons
    if (pubGroupSelect) {
        pubGroupSelect.onchange = (e) => {
            const gid = e.target.value;
            const modSelect = document.getElementById('pub-lesson-module');
            const groupData = state.teacherGroups.find(tg => tg.group._id === gid);
            if (groupData && modSelect) {
                modSelect.disabled = false;
                modSelect.innerHTML = '<option value="" disabled selected>Select Module</option>';
                groupData.modules.forEach(m => {
                    modSelect.innerHTML += `<option value="${m._id}">${m.name}</option>`;
                });
            }
        };
    }

    // Dynamic Module Selection for Homework
    if (hwGroupSelect) {
        hwGroupSelect.onchange = (e) => {
            const gid = e.target.value;
            const modSelect = document.getElementById('hw-module');
            const groupData = state.teacherGroups.find(tg => tg.group._id === gid);
            if (groupData && modSelect) {
                modSelect.disabled = false;
                modSelect.innerHTML = '<option value="" disabled selected>Select Module</option>';
                groupData.modules.forEach(m => {
                    modSelect.innerHTML += `<option value="${m._id}">${m.name}</option>`;
                });
            }
        };
    }

    // Dynamic Module Selection for Exams
    if (examGroupSelect) {
        examGroupSelect.onchange = (e) => {
            const gid = e.target.value;
            const modSelect = document.getElementById('exam-module');
            const groupData = state.teacherGroups.find(tg => tg.group._id === gid);
            if (groupData && modSelect) {
                modSelect.disabled = false;
                modSelect.innerHTML = '<option value="" disabled selected>Select Module</option>';
                groupData.modules.forEach(m => {
                    modSelect.innerHTML += `<option value="${m._id}">${m.name}</option>`;
                });
            }
        };
    }
}

window.toggleHwRes = function(type) {
    const linkDiv = document.getElementById('hw-input-link');
    const fileDiv = document.getElementById('hw-input-file');
    if (type === 'link') {
        linkDiv.classList.remove('hidden');
        fileDiv.classList.add('hidden');
    } else {
        linkDiv.classList.add('hidden');
        fileDiv.classList.remove('hidden');
    }
}

window.openHomeworkModal = function() {
    const modal = document.getElementById('homework-modal');
    const form = document.getElementById('form-homework');
    if (!modal || !form) return;

    form.reset();
    window.toggleHwRes('link');
    modal.classList.remove('hidden');
};

window.closeHomeworkModal = function() {
    const modal = document.getElementById('homework-modal');
    if (modal) modal.classList.add('hidden');
};

window.openGroupDetail = async function(groupId) {
    const groupData = state.teacherGroups.find(tg => tg.group._id === groupId);
    if (!groupData) return;

    showLoader(true);
    try {
        const [students, lessons] = await Promise.all([
            api.getGroupStudents(groupId),
            api.getGroupLessons(groupId)
        ]);
        
        document.getElementById('view-group-name').textContent = groupData.group.name;
        document.getElementById('view-group-filiere').textContent = `Assigned Modules: ${groupData.modules.length}`;
        
        // Populate Lesson Module Select
        const lessonModSelect = document.getElementById('lesson-module');
        if (lessonModSelect) {
            lessonModSelect.innerHTML = '<option value="" disabled selected>Select Module</option>';
            groupData.modules.forEach(m => {
                lessonModSelect.innerHTML += `<option value="${m._id}">${m.name}</option>`;
            });
        }

        // Render Taught Modules Badges
        const modUl = document.getElementById('view-group-modules');
        modUl.innerHTML = '';
        groupData.modules.forEach(m => {
            modUl.innerHTML += `<li><span class="badge badge-pending">${m.name}</span></li>`;
        });

        const studUl = document.getElementById('view-group-students');
        studUl.innerHTML = students.length ? '' : '<li class="empty-state">No students in this group.</li>';
        students.forEach(s => {
            studUl.innerHTML += `<li><div><strong>${s.name}</strong><br><small>${s.email}</small></div></li>`;
        });

        // Store current groupId for lesson form
        state.activeGroupId = groupId;
        renderGroupLessons(lessons);

        switchSection('sec-group-details');
    } catch (err) {
        console.error("Group Detail Error:", err);
    } finally { showLoader(false); }
};

function renderGroupLessons(lessons) {
    const list = document.getElementById('list-group-lessons');
    if (!list) return;

    list.innerHTML = '';
    if (lessons.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="4" style="text-align:center; color:var(--text-muted); padding:2rem;">No lessons published for this group yet.</td></tr>';
        return;
    }

    lessons.forEach(l => {
        const moduleName = l.moduleId?.name || 'Unknown';
        const contentPreview = l.content
            ? (l.content.length > 120 ? l.content.substring(0, 120) + '...' : l.content)
            : '—';
        const resourceCell = l.fileUrl
            ? `<a href="${l.fileUrl}" target="_blank" class="btn btn-outline btn-small">Download</a>`
            : '<span class="text-muted">—</span>';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${l.title}</strong></td>
            <td><span class="badge badge-completed" style="font-size:0.75rem;">${moduleName}</span></td>
            <td style="max-width:320px; color:var(--text-muted); font-size:0.9rem;">${contentPreview}</td>
            <td style="text-align:center;">${resourceCell}</td>
        `;
        list.appendChild(row);
    });
}

function renderLearningResources() {
    const list = document.getElementById('list-student-resources');
    if (!list) return;
    list.innerHTML = '';

    if (state.studentLessons.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="5" style="text-align:center; color:var(--text-muted); padding:2rem;">No learning resources available yet.</td></tr>';
        return;
    }

    state.studentLessons.forEach(l => {
        const moduleName = l.moduleId?.name || 'Unknown';
        const description = l.content
            ? (l.content.length > 120 ? l.content.substring(0, 120) + '...' : l.content)
            : 'No description available.';
        const resourceCell = l.fileUrl
            ? `<a href="${l.fileUrl}" target="_blank" class="btn btn-primary btn-small">Download</a>`
            : '<span class="text-muted">—</span>';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><span class="badge badge-pending" style="font-size:0.75rem;">${moduleName}</span></td>
            <td><strong>${l.title}</strong></td>
            <td style="max-width:280px; color:var(--text-muted); font-size:0.9rem;">${description}</td>
            <td>${l.teacherId?.name || '—'}</td>
            <td style="text-align:center;">${resourceCell}</td>
        `;
        list.appendChild(row);
    });
}

function renderTeacherHistory() {
    const list = document.getElementById('list-teacher-history');
    if (!list) return;
    list.innerHTML = '';

    if (state.teacherHistory.length === 0) {
        list.innerHTML = '<div class="empty-state">You haven\'t published any lessons yet.</div>';
        return;
    }

    const history = [...state.teacherHistory].sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));

    history.forEach((l, index) => {
        const date = new Date(l.createdAt || l.date || Date.now());
        const dateString = date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        const status = (l.status || 'published').toLowerCase();
        const category = l.category || (l.moduleId ? l.moduleId.name : 'General');
        const version = l.version || 'v1.0';
        const statusClass = status === 'draft' ? 'status-dot-draft' : 'status-dot-published';
        const statusText = status === 'draft' ? 'Draft' : 'Published';
        const isLatest = index === 0;

        list.innerHTML += `
            <li class="publication-card${isLatest ? ' latest' : ''}">
                <div class="publication-card-top">
                    <div class="publication-card-meta">
                        <div class="publication-card-badges">
                            <span class="badge badge-tag">${l.groupId ? l.groupId.name : 'Unknown Group'}</span>
                            <span class="badge badge-tag badge-secondary">${category}</span>
                        </div>
                        <span class="status-dot ${statusClass}">${statusText}</span>
                    </div>
                    ${isLatest ? '<span class="latest-pill">Latest</span>' : ''}
                </div>

                <h3 class="publication-card-title">${l.title}</h3>

                <div class="publication-card-info">
                    <span class="pub-date"><span class="date-icon">📅</span>${dateString}</span>
                </div>

                <div class="publication-card-footer">
                    ${l.fileUrl ? `<a href="${l.fileUrl}" target="_blank" class="btn btn-outline btn-small">View resource</a>` : '<span class="text-muted">No resource link</span>'}
                </div>
            </li>
        `;
    });
}

function renderTeacherHomework() {
    const list = document.getElementById('list-teacher-homework');
    if (!list) return;
    list.innerHTML = '';

    if (state.teacherHomework.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No active assignments to track.</td></tr>';
        return;
    }

    state.teacherHomework.forEach(hw => {
        const deadline = new Date(hw.deadline);
        const isExpired = deadline < new Date();
        const dateStr = deadline.toLocaleString();
        const groupName = hw.groupId ? hw.groupId.name : 'Unknown Group';
        const moduleName = hw.moduleId ? hw.moduleId.name : 'Unknown Module';
        const fileAction = hw.fileUrl
            ? `<a href="${hw.fileUrl}" target="_blank" class="btn btn-outline btn-small" title="Open attached file">📎</a>`
            : '<span class="text-muted">-</span>';
        
        list.innerHTML += `
            <tr>
                <td><span class="badge ${isExpired ? 'badge-danger' : 'badge-completed'}">${isExpired ? 'Expired' : 'Active'}</span></td>
                <td>${groupName}</td>
                <td>${moduleName}</td>
                <td>${hw.title}</td>
                <td style="color:${isExpired ? 'var(--danger)' : 'var(--text)'}; font-weight:600;">${dateStr}</td>
                <td>
                    <button class="btn btn-outline btn-small" title="View submissions" onclick="openSubmissionsModal('${hw._id}', '${hw.title.replace(/'/g, "\\'")}')">👁</button>
                </td>
                <td>${fileAction}</td>
            </tr>
        `;
    });
}


/** @deprecated Use renderTasks() — kept so older calls still refresh the unified planner */
function renderStudentHomework() {
    renderTasks();
}

function showLoader(show) {
    const l = document.getElementById('global-loader');
    if (l) show ? l.classList.remove('hidden') : l.classList.add('hidden');
}


// --- RENDERERS ---

function renderDashboardStats() {
    const statsGrid = document.getElementById('dashboard-stats');
    if (!statsGrid) return;

    if (state.user.role === 'student') {
        const plannerItems = getStudyPlannerItems();
        const pending = plannerItems.filter((i) => i.isPending).length;
        const done = plannerItems.filter((i) => i.kind === 'personal' && i.isCompleted).length;

        statsGrid.innerHTML = `
            <div class="stat-card"><h3>${plannerItems.length}</h3><p>Planner Items</p></div>
            <div class="stat-card"><h3 class="text-danger">${pending}</h3><p>Pending</p></div>
            <div class="stat-card" style="border-color: var(--success);"><h3 style="color: var(--success);">${done}</h3><p>Completed</p></div>
            <div class="stat-card" style="border-color: var(--accent);"><h3 style="color: var(--accent);">${state.exams.length}</h3><p>Upcoming Exams</p></div>
        `;
    } else if (state.user.role === 'teacher') {
        const teacherResourcesCount = state.resources.filter(res => {
            const ownerId = res.uploadedBy?._id || res.uploadedBy?.id;
            return ownerId === state.user._id || ownerId === state.user.id;
        }).length || state.resources.length;
        const groupsCount = state.teacherGroups?.length || 0;
        const modulesCount = new Set(
            (state.teacherGroups || []).flatMap(item => (item.modules || []).map(module => module._id))
        ).size;
        const studentsCount = state.students?.length || 0;
        const homeworkCount = state.teacherHomework?.length || 0;
        const examCount = state.teacherExams?.length || 0;

        statsGrid.innerHTML = `
            <div class="stat-card"><h3>${groupsCount}</h3><p>Associated Groups</p></div>
            <div class="stat-card"><h3>${modulesCount}</h3><p>Associated Modules</p></div>
            <div class="stat-card"><h3>${studentsCount}</h3><p>Students Reached</p></div>
            <div class="stat-card"><h3>${homeworkCount + examCount}</h3><p>Assignments + Exams</p></div>
        `;
    }
}

function renderSubjects() {
    const list = document.getElementById('list-subjects');
    const tSel = document.getElementById('task-subject');
    const eSel = document.getElementById('personal-exam-subject');
    if (!list) return;

    list.innerHTML = '';
    const placeholder = '<option value="" disabled selected>Select Subject</option>';
    if (tSel) tSel.innerHTML = placeholder;
    if (eSel) eSel.innerHTML = placeholder;

    // Source data: Unified logic for students (assignments) vs others (personal subjects)
    let subjectsToRender = [];

    if (state.user.role === 'student' && state.studentProfile && state.studentProfile.assignments) {
        // Map assignments to a unified "subject" like object for the UI
        subjectsToRender = state.studentProfile.assignments.map(a => ({
            _id: a.moduleId._id,
            name: a.moduleId.name,
            teacherName: a.teacherId.name,
            isOfficial: true
        }));
    } else {
        subjectsToRender = state.subjects.map(s => ({
            _id: s._id,
            name: s.name,
            isOfficial: false
        }));
    }

    if (subjectsToRender.length === 0) {
        list.innerHTML = '<div class="empty-state">No subjects or modules assigned yet.</div>';
        return;
    }

    subjectsToRender.forEach(sub => {
        const badge = sub.isOfficial ? '<span class="badge badge-pending">Official Module</span>' : '<span class="badge badge-completed">Personal Subject</span>';
        const subtext = sub.teacherName ? `<br><small class="text-muted">Teacher: ${sub.teacherName}</small>` : '';
        const clickHandler = (state.user.role === 'student' && sub.isOfficial)
            ? `onclick="openSubjectWorkspace('${sub._id}', '${sub.name.replace(/'/g, "\\'")}', '${(sub.teacherName || '').replace(/'/g, "\\'")}')" style="cursor:pointer;"`
            : '';
        
        list.innerHTML += `
            <li class="card" ${clickHandler}>
                <div style="width:100%;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.5rem;">
                        <strong>${sub.name}</strong>
                        ${badge}
                    </div>
                    ${subtext}
                </div>
            </li>
        `;
        
        const opt = `<option value="${sub._id}">${sub.name}</option>`;
        if (tSel) tSel.innerHTML += opt;
        if (eSel) eSel.innerHTML += opt;
    });
}

function getStudyPlannerItems() {
    const items = [];

    (state.tasks || []).forEach((task) => {
        items.push({
            kind: 'personal',
            sortDate: new Date(task.date),
            isPending: task.status !== 'completed',
            isCompleted: task.status === 'completed',
            task,
        });
    });

    if (state.user.role === 'student') {
        (state.studentHomework || []).forEach((hw) => {
            const deadline = new Date(hw.deadline);
            const isExpired = deadline < new Date();
            items.push({
                kind: 'homework',
                sortDate: deadline,
                isPending: !isExpired,
                isCompleted: false,
                isExpired,
                homework: hw,
            });
        });
    }

    return items.sort((a, b) => a.sortDate - b.sortDate);
}

function renderTasks() {
    const list = document.getElementById('list-tasks');
    if (!list) return;
    list.innerHTML = '';

    let items = getStudyPlannerItems();

    if (state.taskFilter === 'pending') {
        items = items.filter((item) => item.isPending);
    } else if (state.taskFilter === 'completed') {
        items = items.filter((item) => item.isCompleted);
    }

    if (items.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="6" style="text-align:center; color:var(--text-muted); padding:2rem;">No items to show.</td></tr>';
        return;
    }

    items.forEach((item) => {
        const row = document.createElement('tr');

        if (item.kind === 'personal') {
            const task = item.task;
            const done = task.status === 'completed';
            const badge = done ? 'badge-completed' : 'badge-pending';
            const statusLabel = done ? 'Completed' : 'Personal';
            const action = !done
                ? `<button class="btn btn-outline btn-small" onclick="handleCompleteTask('${task._id}')">Complete</button>`
                : '<span style="color:var(--success); font-weight:700;">Done</span>';

            row.innerHTML = `
                <td><span class="badge ${badge}">${statusLabel}</span></td>
                <td>${task.subjectId?.name || 'Subject'}</td>
                <td><strong>${task.title}</strong></td>
                <td>${utils.formatDate(task.date)}</td>
                <td>—</td>
                <td style="text-align:center;">${action}</td>
            `;
        } else {
            const hw = item.homework;
            const deadline = new Date(hw.deadline);
            const isExpired = deadline < new Date();
            const dateStr = deadline.toLocaleString();
            const moduleName = hw.moduleId?.name || 'Unknown';
            const teacherName = hw.teacherId?.name || '—';
            const actionBtn = `<button class="btn btn-outline btn-small" onclick="event.stopPropagation(); openHomeworkDetails('${hw._id}')">View Details</button>`;

            row.style.cursor = 'pointer';
            row.onclick = () => openHomeworkDetails(hw._id);
            row.innerHTML = `
                <td><span class="badge ${isExpired ? 'badge-danger' : 'badge-pending'}">${isExpired ? 'Past due' : 'Homework'}</span></td>
                <td>${moduleName}</td>
                <td><strong>${hw.title}</strong></td>
                <td style="color:${isExpired ? 'var(--danger)' : 'var(--text)'}; font-weight:600;">${dateStr}</td>
                <td>${teacherName}</td>
                <td style="text-align:center;">${actionBtn}</td>
            `;
        }

        list.appendChild(row);
    });
}

function renderPersonalExams() {
    const list = document.getElementById('list-personal-exams');
    if (!list) return;
    list.innerHTML = '';

    if (state.exams.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="3" style="text-align:center; color:var(--text-muted); padding:2rem;">No scheduled personal exams.</td></tr>';
        return;
    }

    state.exams.forEach(exam => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${exam.subjectId?.name || 'Subject'}</strong></td>
            <td>${utils.formatDate(exam.examDate)}</td>
            <td><span class="badge badge-pending">Reminder</span></td>
        `;
        list.appendChild(row);
    });
}

function renderTeacherExams() {
    const list = document.getElementById('list-teacher-exams');
    if (!list) return;
    list.innerHTML = '';

    if (state.teacherExams.length === 0) {
        list.innerHTML = '<div class="empty-state">No exams scheduled in your history.</div>';
        return;
    }

    state.teacherExams.forEach(exam => {
        const date = new Date(exam.examDate).toLocaleString();
        list.innerHTML += `
            <li class="card">
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                        <div style="display:flex; gap:0.5rem; margin-bottom:0.75rem;">
                            <span class="badge badge-completed">${exam.groupId ? exam.groupId.name : 'Unknown Group'}</span>
                            <span class="badge badge-pending">${exam.moduleId ? exam.moduleId.name : 'Unknown Module'}</span>
                        </div>
                        <h3 style="margin-bottom:0.5rem;">${exam.title}</h3>
                        <p class="text-muted" style="font-size:0.85rem; margin-bottom:0.5rem;">${exam.description || 'No description'}</p>
                        <p style="font-size:0.8rem; font-weight:600; color:var(--primary);">Date: ${date}</p>
                    </div>
                </div>
            </li>
        `;
    });
}

function renderStudentExams() {
    const schoolExamsList = document.getElementById('list-exams');
    if (!schoolExamsList) return;
    schoolExamsList.innerHTML = '';

    if (state.studentExams.length === 0) {
        schoolExamsList.innerHTML = '<tr class="empty-row"><td colspan="5" style="text-align:center; color:var(--text-muted); padding:2rem;">No official exams scheduled. Good luck!</td></tr>';
        return;
    }

    state.studentExams.forEach(exam => {
        const date = new Date(exam.examDate).toLocaleString();
        const moduleName = exam.moduleId?.name || 'Unknown';
        const teacherName = exam.teacherId?.name || '—';
        const description = exam.description
            ? (exam.description.length > 120 ? exam.description.substring(0, 120) + '...' : exam.description)
            : 'No details provided';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><span class="badge badge-danger" style="font-size:0.75rem;">${moduleName}</span></td>
            <td><strong>${exam.title}</strong></td>
            <td style="max-width:280px; color:var(--text-muted); font-size:0.9rem;">${description}</td>
            <td>${teacherName}</td>
            <td style="color:var(--danger); font-weight:600;">${date}</td>
        `;
        schoolExamsList.appendChild(row);
    });
}

function renderRecommendations() {
    if (!state.recommendations) return;
    const foc = document.getElementById('rec-focus');
    const rea = document.getElementById('rec-reason');
    if (foc) foc.textContent = state.recommendations.todayFocus;
    if (rea) rea.textContent = state.recommendations.reason;

    const weakList = document.getElementById('list-weak-subjects');
    if (!weakList) return;
    weakList.innerHTML = '';
    
    if (state.recommendations.weakSubjects.length === 0) {
        weakList.innerHTML = '<li style="justify-content:center; color:var(--success);">Performance stable across all topics.</li>';
    } else {
        state.recommendations.weakSubjects.forEach(sub => {
            weakList.innerHTML += `<li><strong>${sub}</strong><span class="badge badge-danger">Needs Focus</span></li>`;
        });
    }
}

function renderResources() {
    const list = document.getElementById('list-resources');
    if (!list) return;
    list.innerHTML = '';

    if (state.resources.length === 0) {
        list.innerHTML = '<div class="empty-state">No resources shared.</div>';
        return;
    }

    state.resources.forEach(res => {
        list.innerHTML += `
            <div class="resource-card">
                <a href="${res.fileUrl}" target="_blank" class="resource-title">${res.title}</a>
                <div class="resource-meta">
                    <span class="badge badge-pending">${res.subject}</span>
                    <span>By: ${res.uploadedBy?.name || 'Admin'}</span>
                </div>
                <p style="font-size:0.9rem; margin-top: 0.5rem;">${res.description}</p>
            </div>
        `;
    });
}

function renderStudents() {
    const list = document.getElementById('list-students');
    if (!list) return;
    list.innerHTML = '';
    state.students.forEach(s => {
        list.innerHTML += `<li><div><strong>${s.name}</strong><br><small>${s.email}</small></div></li>`;
    });
}

function renderAnalytics() {
    const stats = document.getElementById('analytics-stats');
    if (!stats) return;
    stats.innerHTML = `
        <div class="stat-card"><h3>${state.students.length}</h3><p>Students</p></div>
        <div class="stat-card"><h3>${state.resources.length}</h3><p>Resources</p></div>
        
    `;
}

window.copyToClipboard = function(text, btn) {
    navigator.clipboard.writeText(text).then(() => {
        const old = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => btn.textContent = old, 2000);
    });
};

// --- SCHOOL ADMIN ---

function renderSchoolDashboard() {
    const s = document.getElementById('school-stats');
    if (!s || !state.schoolDashboard) return;
    s.innerHTML = `
        <div class="card" style="border-left: 4px solid var(--accent);">
            <p style="font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.4rem;">Teachers</p>
            <h4 style="font-size: 1.9rem; font-weight: 800; color: var(--text); letter-spacing: -0.04em;">${state.schoolDashboard.teachers || 0}</h4>
        </div>
        <div class="card" style="border-left: 4px solid var(--accent-2);">
            <p style="font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.4rem;">Students</p>
            <h4 style="font-size: 1.9rem; font-weight: 800; color: var(--text); letter-spacing: -0.04em;">${state.schoolDashboard.students || 0}</h4>
        </div>
        <div class="card" style="border-left: 4px solid var(--accent-3);">
            <p style="font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.4rem;">Personnel</p>
            <h4 style="font-size: 1.9rem; font-weight: 800; color: var(--text); letter-spacing: -0.04em;">${(state.schoolDashboard.teachers || 0) + (state.schoolTeachers?.length || 0)}</h4>
        </div>
        <div class="card" style="border-left: 4px solid var(--success);">
            <p style="font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.4rem;">Filieres</p>
            <h4 style="font-size: 1.9rem; font-weight: 800; color: var(--text); letter-spacing: -0.04em;">${state.filieres?.length || 0}</h4>
        </div>
        <div class="card" style="border-left: 4px solid var(--warning);">
            <p style="font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.4rem;">Groups</p>
            <h4 style="font-size: 1.9rem; font-weight: 800; color: var(--text); letter-spacing: -0.04em;">${state.groups?.length || 0}</h4>
        </div>
        <div class="card" style="border-left: 4px solid var(--danger);">
            <p style="font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 0.4rem;">Modules</p>
            <h4 style="font-size: 1.9rem; font-weight: 800; color: var(--text); letter-spacing: -0.04em;">${state.modules?.length || 0}</h4>
        </div>
    `;
}

function renderSchoolUsers(role) {
    const tbody = document.getElementById(`school-list-${role}s`);
    const users = role === 'teacher' ? state.schoolTeachers : state.schoolStudents;
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (users.length === 0) {
        const colspan = role === 'teacher' ? 3 : 4;
        tbody.innerHTML = `<tr class="empty-row"><td colspan="${colspan}" style="text-align: center; color: var(--text-muted); padding: 2rem;">No ${role}s found</td></tr>`;
        return;
    }

    users.forEach(u => {
        let groupName = '-';
        if (role === 'student' && u.groupId) {
            if (typeof u.groupId === 'string') {
                // Look up group name from state.groups
                const group = state.groups.find(g => g._id === u.groupId);
                groupName = group ? group.name : u.groupId;
            } else {
                groupName = u.groupId.name || u.groupId._id || '-';
            }
        }
        
        const row = document.createElement('tr');
        let html = `
            <td><strong>${u.name}</strong></td>
            <td>${u.email}</td>`;
        
        if (role === 'student') {
            html += `<td>${groupName}</td>`;
        }
        
        html += `<td>
                <button class="btn btn-danger btn-small" onclick="deleteSchoolUser('${u._id}', '${role}')">Remove</button>
            </td>
        `;
        
        row.innerHTML = html;
        tbody.appendChild(row);
    });
}

function renderHierarchy() {
    renderHierarchyPreviews();
    renderHierarchyTables();
    renderAssignmentsPreviews();
    renderAssignmentsTable();
    updateHierarchySelects();
}

function renderHierarchyPreviews() {
    // Filieres Preview (max 3 items)
    const fiPreview = document.getElementById('list-filieres-preview');
    if (fiPreview) {
        fiPreview.innerHTML = '';
        if (!state.filieres || state.filieres.length === 0) {
            fiPreview.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No filieres yet</div>';
        } else {
            state.filieres.slice(0, 3).forEach(f => {
                const groupCount = (state.groups || []).filter(g => g.filiereId && (g.filiereId._id === f._id || g.filiereId === f._id)).length;
                const card = document.createElement('div');
                card.className = 'hierarchy-card';
                card.innerHTML = `
                    <div class="hierarchy-card-title">${f.name || 'Unnamed'}</div>
                    <div class="hierarchy-card-meta">${groupCount} group(s)</div>
                    <button class="btn btn-outline btn-small" onclick="deleteItem('filiere', '${f._id}')" style="margin-top: auto;">Remove</button>
                `;
                fiPreview.appendChild(card);
            });
        }
    }

    // Modules Preview (max 2 items)
    const moPreview = document.getElementById('list-modules-preview');
    if (moPreview) {
        moPreview.innerHTML = '';
        if (!state.modules || state.modules.length === 0) {
            moPreview.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No modules yet</div>';
        } else {
            state.modules.slice(0, 2).forEach(m => {
                const filiereDisplay = m.filiereId ? (m.filiereId.name || m.filiereId._id || 'Unknown') : 'No Filiere';
                const card = document.createElement('div');
                card.className = 'hierarchy-card';
                card.innerHTML = `
                    <div class="hierarchy-card-title">${m.name || 'Unnamed'}</div>
                    <div class="hierarchy-card-meta">${filiereDisplay}</div>
                    <div class="hierarchy-card-meta">${m.description || 'No description'}</div>
                    <button class="btn btn-outline btn-small" onclick="deleteItem('module', '${m._id}')" style="margin-top: auto;">Remove</button>
                `;
                moPreview.appendChild(card);
            });
        }
    }

    // Groups Preview (max 3 items)
    const grPreview = document.getElementById('list-groups-preview');
    if (grPreview) {
        grPreview.innerHTML = '';
        if (!state.groups || state.groups.length === 0) {
            grPreview.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No groups yet</div>';
        } else {
            state.groups.slice(0, 3).forEach(g => {
                const studentCount = (state.schoolStudents || []).filter(s => s.groupId && (s.groupId._id === g._id || s.groupId === g._id)).length;
                const card = document.createElement('div');
                card.className = 'hierarchy-card';
                const filiereDisplay = g.filiereId ? (g.filiereId.name || g.filiereId._id || 'Unknown') : 'No Filiere';
                card.innerHTML = `
                    <div class="hierarchy-card-title">${g.name || 'Unnamed'}</div>
                    <div class="hierarchy-card-meta">${filiereDisplay}</div>
                    <div class="hierarchy-card-meta">${studentCount} student(s)</div>
                    <div class="hierarchy-card-actions">
                        <button class="btn btn-outline btn-small" onclick="switchSection('sec-group-details-admin'); loadGroupDetails('${g._id}')" style="flex: 1;">Details ></button>
                        <button class="btn btn-danger btn-small" onclick="deleteItem('group', '${g._id}')">Remove</button>
                    </div>
                `;
                grPreview.appendChild(card);
            });
        }
    }
}

function renderAssignmentsPreviews() {
    const preview = document.getElementById('list-assignments-preview');
    if (!preview) return;
    
    preview.innerHTML = '';
    if (!state.assignments || state.assignments.length === 0) {
        preview.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No assignments yet</div>';
    } else {
        state.assignments.slice(0, 3).forEach(a => {
            const moduleDisplay = a.moduleId ? (a.moduleId.name || a.moduleId._id || 'Unknown') : 'Unknown Module';
            const teacherDisplay = a.teacherId ? (a.teacherId.name || a.teacherId._id || 'Unknown') : 'Unassigned';
            const groupDisplay = a.groupId ? (a.groupId.name || a.groupId._id || 'Unknown') : 'Unknown Group';
            
            const card = document.createElement('div');
            card.className = 'hierarchy-card';
            card.innerHTML = `
                <div class="hierarchy-card-title">${moduleDisplay}</div>
                <div class="hierarchy-card-meta">Teacher: ${teacherDisplay}</div>
                <div class="hierarchy-card-meta">Group: ${groupDisplay}</div>
                <button class="btn btn-danger btn-small" onclick="deleteItem('assignment', '${a._id}')" style="margin-top: auto;">Remove</button>
            `;
            preview.appendChild(card);
        });
    }
}

function renderHierarchyTables() {
    console.log('renderHierarchyTables called');
    console.log('state.filieres:', state.filieres);
    console.log('state.modules:', state.modules);
    console.log('state.groups:', state.groups);
    console.log('state.assignments:', state.assignments);

    // Filieres Table
    const fiTable = document.getElementById('list-filieres-table');
    console.log('Filieres table element:', fiTable);
    if (fiTable) {
        fiTable.innerHTML = '';
        if (!state.filieres || state.filieres.length === 0) {
            console.log('No filieres to render');
            fiTable.innerHTML = '<tr class="empty-row"><td colspan="3" style="text-align: center; color: var(--text-muted); padding: 2rem;">No filieres yet</td></tr>';
        } else {
            console.log('Rendering', state.filieres.length, 'filieres');
            state.filieres.forEach(f => {
                const groupCount = (state.groups || []).filter(g => g.filiereId && (g.filiereId._id === f._id || g.filiereId === f._id)).length;
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${f.name || 'Unnamed'}</strong></td>
                    <td>${groupCount}</td>
                    <td><button class="btn btn-danger btn-small" onclick="deleteItem('filiere', '${f._id}')">Remove</button></td>
                `;
                fiTable.appendChild(row);
            });
        }
    }

    // Modules Table
    const moTable = document.getElementById('list-modules-table');
    console.log('Modules table element:', moTable);
    if (moTable) {
        moTable.innerHTML = '';
        if (!state.modules || state.modules.length === 0) {
            console.log('No modules to render');
            moTable.innerHTML = '<tr class="empty-row"><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">No modules yet</td></tr>';
        } else {
            console.log('Rendering', state.modules.length, 'modules');
            state.modules.forEach(m => {
                const filiereDisplay = m.filiereId ? (m.filiereId.name || m.filiereId._id || '-') : '-';
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${m.name || 'Unnamed'}</strong></td>
                    <td>${filiereDisplay}</td>
                    <td>${m.description || '-'}</td>
                    <td><button class="btn btn-danger btn-small" onclick="deleteItem('module', '${m._id}')">Remove</button></td>
                `;
                moTable.appendChild(row);
            });
        }
    }

    // Groups Table
    const grTable = document.getElementById('list-groups-table');
    console.log('Groups table element:', grTable);
    if (grTable) {
        grTable.innerHTML = '';
        if (!state.groups || state.groups.length === 0) {
            console.log('No groups to render');
            grTable.innerHTML = '<tr class="empty-row"><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">No groups yet</td></tr>';
        } else {
            console.log('Rendering', state.groups.length, 'groups');
            state.groups.forEach(g => {
                const studentCount = (state.schoolStudents || []).filter(s => s.groupId && (s.groupId._id === g._id || s.groupId === g._id)).length;
                const filiereDisplay = g.filiereId ? (g.filiereId.name || g.filiereId._id || '-') : '-';
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${g.name || 'Unnamed'}</strong></td>
                    <td>${filiereDisplay}</td>
                    <td>${studentCount}</td>
                    <td>
                        <button class="btn btn-outline btn-small" onclick="switchSection('sec-group-details-admin'); loadGroupDetails('${g._id}')" style="margin-right: 0.5rem;">Details ></button>
                        <button class="btn btn-danger btn-small" onclick="deleteItem('group', '${g._id}')">Remove</button>
                    </td>
                `;
                grTable.appendChild(row);
            });
        }
    }
}

function renderAssignmentsTable() {
    const table = document.getElementById('list-assignments-table');
    if (!table) return;
    
    table.innerHTML = '';
    if (!state.assignments || state.assignments.length === 0) {
        table.innerHTML = '<tr class="empty-row"><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">No assignments yet</td></tr>';
    } else {
        state.assignments.forEach(a => {
            const moduleDisplay = a.moduleId ? (a.moduleId.name || a.moduleId._id || 'Unknown') : 'Unknown Module';
            const teacherDisplay = a.teacherId ? (a.teacherId.name || a.teacherId._id || 'Unknown') : 'Unassigned';
            const groupDisplay = a.groupId ? (a.groupId.name || a.groupId._id || 'Unknown') : 'Unknown Group';
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${moduleDisplay}</strong></td>
                <td>${teacherDisplay}</td>
                <td>${groupDisplay}</td>
                <td><button class="btn btn-danger btn-small" onclick="deleteItem('assignment', '${a._id}')">Remove</button></td>
            `;
            table.appendChild(row);
        });
    }
}

window.loadGroupDetails = function(groupId) {
    console.log('loadGroupDetails called with groupId:', groupId);
    const group = state.groups.find(g => g._id === groupId);
    if (!group) {
        console.log('Group not found');
        return;
    }

    document.getElementById('admin-group-detail-title').textContent = group.name;

    // Students table
    const studentsTbody = document.getElementById('admin-group-students-table');
    // Handle both string groupId and object groupId with _id
    const groupStudents = state.schoolStudents.filter(s => {
        if (!s.groupId) return false;
        if (typeof s.groupId === 'string') return s.groupId === groupId;
        return s.groupId._id === groupId;
    });
    console.log('Group students found:', groupStudents.length);
    if (studentsTbody) {
        studentsTbody.innerHTML = '';
        if (groupStudents.length === 0) {
            studentsTbody.innerHTML = '<tr class="empty-row"><td colspan="2" style="text-align: center; color: var(--text-muted); padding: 2rem;">No students in this group</td></tr>';
        } else {
            groupStudents.forEach(s => {
                const row = document.createElement('tr');
                row.innerHTML = `<td><strong>${s.name}</strong></td><td>${s.email}</td>`;
                studentsTbody.appendChild(row);
            });
        }
    }

    // Modules & Teachers table
    const moduleTbody = document.getElementById('admin-group-modules-table');
    if (moduleTbody) {
        moduleTbody.innerHTML = '';
        // Handle both string groupId and object groupId with _id
        const groupAssignments = state.assignments.filter(a => {
            if (!a.groupId) return false;
            if (typeof a.groupId === 'string') return a.groupId === groupId;
            return a.groupId._id === groupId;
        });
        console.log('Group assignments found:', groupAssignments.length);
        if (groupAssignments.length === 0) {
            moduleTbody.innerHTML = '<tr class="empty-row"><td colspan="2" style="text-align: center; color: var(--text-muted); padding: 2rem;">No modules assigned</td></tr>';
        } else {
            groupAssignments.forEach(a => {
                const row = document.createElement('tr');
                row.innerHTML = `<td><strong>${a.moduleId?.name || 'Unknown'}</strong></td><td>${a.teacherId?.name || 'Unassigned'}</td>`;
                moduleTbody.appendChild(row);
            });
        }
    }
}

function updateHierarchySelects() {
    // Update filiere selects in forms
    const moFiSel = document.getElementById('module-filiere');
    const grFiSel = document.getElementById('group-filiere');
    if (moFiSel) {
        moFiSel.innerHTML = '<option value="" disabled selected>Select Filiere</option>';
        if (state.filieres && state.filieres.length > 0) {
            state.filieres.forEach(f => {
                moFiSel.innerHTML += `<option value="${f._id}">${f.name || 'Unnamed'}</option>`;
            });
        }
    }
    if (grFiSel) {
        grFiSel.innerHTML = '<option value="" disabled selected>Select Filiere</option>';
        if (state.filieres && state.filieres.length > 0) {
            state.filieres.forEach(f => {
                grFiSel.innerHTML += `<option value="${f._id}">${f.name || 'Unnamed'}</option>`;
            });
        }
    }

    // Update teacher, group, module selects in assignment form
    const teacherSel = document.getElementById('assign-teacher');
    const groupSel = document.getElementById('assign-group');
    const moduleSel = document.getElementById('assign-module');
    
    if (teacherSel) {
        teacherSel.innerHTML = '<option value="" disabled selected>Select Teacher</option>';
        if (state.schoolTeachers && state.schoolTeachers.length > 0) {
            state.schoolTeachers.forEach(t => {
                teacherSel.innerHTML += `<option value="${t._id}">${t.name || 'Unnamed'}</option>`;
            });
        }
    }
    if (groupSel) {
        groupSel.innerHTML = '<option value="" disabled selected>Select Group</option>';
        if (state.groups && state.groups.length > 0) {
            state.groups.forEach(g => {
                groupSel.innerHTML += `<option value="${g._id}">${g.name || 'Unnamed'}</option>`;
            });
        }
    }
    if (moduleSel) {
        moduleSel.innerHTML = '<option value="" disabled selected>Select Module</option>';
        if (state.modules && state.modules.length > 0) {
            state.modules.forEach(m => {
                moduleSel.innerHTML += `<option value="${m._id}">${m.name || 'Unnamed'}</option>`;
            });
        }
    }
}



window.openSchoolUserModal = function(role) {
    document.getElementById('school-modal-role').value = role;
    document.getElementById('school-modal-title').textContent = `New ${role} Enrollment`;
    
    // Show group for students
    const gCont = document.getElementById('school-modal-group-container');
    const gSel = document.getElementById('school-modal-group');
    if (role === 'student') {
        gCont.classList.remove('hidden');
        gSel.innerHTML = '<option value="" selected>No Group Assigned</option>';
        state.groups.forEach(g => {
            gSel.innerHTML += `<option value="${g._id}">${g.name} (${g.filiereId?.name || 'Filiere'})</option>`;
        });
    } else {
        gCont.classList.add('hidden');
    }

    document.getElementById('school-modal-overlay').classList.remove('hidden');
};

function renderHierarchy() {
    const renderList = (id, items, type) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = items.length ? '' : '<li class="empty-state">No items.</li>';
        items.forEach(i => {
            const sub = i.filiereId ? `<br><small>${i.filiereId.name}</small>` : '';
            el.innerHTML += `<li><div><strong>${i.name}</strong>${sub}</div><button class="btn btn-outline btn-small" onclick="deleteItem('${type}', '${i._id}')">Remove</button></li>`;
        });
    };

    renderList('list-filieres', state.filieres, 'filiere');
    renderList('list-modules', state.modules, 'module');
    renderList('list-groups', state.groups, 'group');

    // Groups select in form
    const gfs = document.getElementById('group-filiere');
    const mfs = document.getElementById('module-filiere');
    if (gfs) {
        gfs.innerHTML = '<option value="" disabled selected>Select Filiere</option>';
        if (mfs) mfs.innerHTML = '<option value="" disabled selected>Select Filiere</option>';
        state.filieres.forEach(f => {
            const opt = `<option value="${f._id}">${f.name}</option>`;
            gfs.innerHTML += opt;
            if (mfs) mfs.innerHTML += opt;
        });
    }

    // Assignments select in form
    const ts = document.getElementById('assign-teacher');
    const gs = document.getElementById('assign-group');
    const ms = document.getElementById('assign-module');
    if (ts) {
        ts.innerHTML = '<option value="" disabled selected>Teacher</option>';
        state.schoolTeachers.forEach(t => ts.innerHTML += `<option value="${t._id}">${t.name}</option>`);
        gs.innerHTML = '<option value="" disabled selected>Group</option>';
        state.groups.forEach(g => gs.innerHTML += `<option value="${g._id}">${g.name}</option>`);
        ms.innerHTML = '<option value="" disabled selected>Module</option>';
        state.modules.forEach(m => ms.innerHTML += `<option value="${m._id}">${m.name}</option>`);
    }

    // Assignments list
    const al = document.getElementById('list-assignments');
    if (al) {
        al.innerHTML = state.assignments.length ? '' : '<li class="empty-state">No assignments.</li>';
        state.assignments.forEach(a => {
            al.innerHTML += `<li>
                <div>
                    <strong>${a.moduleId?.name || 'Module'}</strong> assigned to <strong>${a.teacherId?.name || 'Teacher'}</strong>
                    <br><small>Group: ${a.groupId?.name || 'Group'}</small>
                </div>
            </li>`;
        });
    }
}

window.deleteItem = async function(type, id) {
    if(!confirm(`Remove this ${type}?`)) return;
    try {
        if (type === 'filiere') await api.deleteFiliere(id);
        else if (type === 'group') await api.deleteGroup(id);
        else if (type === 'module') await api.deleteModule(id);
        await refreshDashboardData();
    } catch(err) {}
};

window.closeSchoolModal = function() {
    document.getElementById('school-modal-overlay').classList.add('hidden');
};

window.deleteSchoolUser = async function(id) {
    if(!confirm("Proceed with permanent removal?")) return;
    try {
        await api.deleteSchoolUser(id);
        await refreshDashboardData();
    } catch(err) {}
};


// --- LISTENERS ---

function attachGlobalListeners() {
    const bind = (id, event, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener(event, fn);
    };

    bind('form-school-user', 'submit', async (e) => {
        e.preventDefault();
        try {
            const role = document.getElementById('school-modal-role').value;
            await api.addSchoolUser(role, {
                name: document.getElementById('school-modal-name').value,
                email: document.getElementById('school-modal-email').value,
                password: document.getElementById('school-modal-password').value,
                groupId: document.getElementById('school-modal-group').value || null
            });
            e.target.reset();
            closeSchoolModal();
            utils.showToast("Enrollment successful", 'success');
            await refreshDashboardData();
        } catch(err) {}
    });

    // Hierarchy Listeners
    bind('form-filiere', 'submit', async (e) => {
        e.preventDefault();
        await api.createFiliere({ name: document.getElementById('filiere-name').value });
        e.target.reset();
        await refreshDashboardData();
    });
    bind('form-module', 'submit', async (e) => {
        e.preventDefault();
        await api.createModule({
            name: document.getElementById('module-name').value,
            filiereId: document.getElementById('module-filiere').value,
            description: document.getElementById('module-description').value.trim(),
        });
        e.target.reset();
        await refreshDashboardData();
    });
    bind('form-group', 'submit', async (e) => {
        e.preventDefault();
        await api.createGroup({ 
            name: document.getElementById('group-name').value,
            filiereId: document.getElementById('group-filiere').value 
        });
        e.target.reset();
        await refreshDashboardData();
    });
    bind('form-homework', 'submit', async (e) => {
        e.preventDefault();
        try {
            showLoader(true);
            const formData = new FormData();
            formData.append('title', document.getElementById('hw-title').value);
            formData.append('instructions', document.getElementById('hw-instructions').value);
            formData.append('groupId', document.getElementById('hw-group').value);
            formData.append('moduleId', document.getElementById('hw-module').value);
            formData.append('deadline', document.getElementById('hw-deadline').value);

            const type = document.querySelector('input[name="hw-res-type"]:checked').value;
            if (type === 'file') {
                const fileInput = document.getElementById('hw-file');
                if (fileInput.files[0]) formData.append('file', fileInput.files[0]);
            } else {
                formData.append('fileUrl', document.getElementById('hw-url').value);
            }

            await api.createHomework(formData);
            e.target.reset();
            window.toggleHwRes('link');
            closeHomeworkModal();
            utils.showToast('Assignment published successfully!', 'success');
            refreshDashboardData();
        } catch (err) {
            utils.showToast('error', 'Failed to publish assignment');
        } finally {
            showLoader(false);
        }
    });

    bind('form-publish-lesson', 'submit', async (e) => {
        e.preventDefault();
        try {
            showLoader(true);
            const formData = new FormData();
            formData.append('title', document.getElementById('pub-lesson-title').value);
            formData.append('content', document.getElementById('pub-lesson-content').value);
            formData.append('groupId', document.getElementById('pub-lesson-group').value);
            formData.append('moduleId', document.getElementById('pub-lesson-module').value);

            const type = document.querySelector('input[name="resource-type"]:checked').value;
            if (type === 'file') {
                const fileInput = document.getElementById('pub-lesson-file');
                if (fileInput.files[0]) {
                    formData.append('file', fileInput.files[0]);
                }
            } else {
                formData.append('fileUrl', document.getElementById('pub-lesson-url').value);
            }

            await api.createLesson(formData);
            
            e.target.reset();
            window.toggleResourceType('link'); // reset UI
            utils.showToast('Lesson with resource published successfully!', 'success');
            refreshDashboardData();
        } catch (err) {
            utils.showToast('error', 'Failed to publish lesson');
        } finally {
            showLoader(false);
        }
    });

    bind('form-lesson', 'submit', async (e) => {
        e.preventDefault();
        try {
            await api.createLesson({
                title: document.getElementById('lesson-title').value,
                moduleId: document.getElementById('lesson-module').value,
                content: document.getElementById('lesson-content').value,
                fileUrl: document.getElementById('lesson-url').value,
                groupId: state.activeGroupId
            });
            e.target.reset();
            document.getElementById('form-lesson-container').classList.add('hidden');
            utils.showToast('Lesson published successfully!', 'success');
            // Refresh detailed view
            openGroupDetail(state.activeGroupId);
        } catch (err) {
            utils.showToast('error', 'Failed to publish lesson');
        }
    });

    bind('form-assignment', 'submit', async (e) => {
        e.preventDefault();
        await api.createAssignment({
            teacherId: document.getElementById('assign-teacher').value,
            groupId: document.getElementById('assign-group').value,
            moduleId: document.getElementById('assign-module').value
        });
        e.target.reset();
        utils.showToast("Assignment confirmed", 'success');
        await refreshDashboardData();
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.onclick = (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            state.taskFilter = e.target.dataset.filter;
            renderTasks();
        };
    });

    bind('form-subject', 'submit', async (e) => {
        e.preventDefault();
        try {
            await api.createSubject({ name: document.getElementById('subject-name').value });
            e.target.reset();
            await refreshDashboardData();
        } catch(err) {}
    });

    bind('form-task', 'submit', async (e) => {
        e.preventDefault();
        const subjectId = document.getElementById('task-subject').value;
        if (!subjectId) {
            utils.showToast('Please select a subject or module.', 'warning');
            return;
        }
        try {
            await api.createTask({
                title: document.getElementById('task-title').value,
                subjectId,
                date: document.getElementById('task-date').value
            });
            e.target.reset();
            utils.showToast('Task created successfully!', 'success');
            await refreshDashboardData();
        } catch (err) {
            console.error('Create task error:', err);
        }
    });

    bind('form-personal-exam', 'submit', async (e) => {
        e.preventDefault();
        const subjectId = document.getElementById('personal-exam-subject').value;
        if (!subjectId) {
            utils.showToast('Please select a subject or module.', 'warning');
            return;
        }
        try {
            await api.createPersonalExam({
                subjectId,
                examDate: document.getElementById('personal-exam-date').value
            });
            e.target.reset();
            utils.showToast('Personal reminder added', 'success');
            await refreshDashboardData();
        } catch (err) {
            console.error('Personal reminder API error:', err);
            utils.showToast(err.message || 'Failed to add personal reminder', 'error');
        }
    });

    bind('form-exam', 'submit', async (e) => {
        e.preventDefault();
        try {
            showLoader(true);
            await api.createTeacherExam({
                title: document.getElementById('exam-title').value,
                description: document.getElementById('exam-description').value,
                examDate: document.getElementById('exam-date').value,
                groupId: document.getElementById('exam-group').value,
                moduleId: document.getElementById('exam-module').value
            });
            e.target.reset();
            utils.showToast('Exam scheduled successfully!', 'success');
            await refreshDashboardData();
        } catch (err) {
            utils.showToast('Failed to schedule exam', 'error');
        } finally {
            showLoader(false);
        }
    });

    bind('form-resource', 'submit', async (e) => {
        e.preventDefault();
        try {
            await api.createResource({
                title: document.getElementById('res-title').value,
                description: document.getElementById('res-desc').value,
                fileUrl: document.getElementById('res-url').value,
                subject: document.getElementById('res-subject').value
            });
            e.target.reset();
            utils.showToast("Published", 'success');
            await refreshDashboardData();
        } catch(err) {}
    });

    bind('content-type', 'change', (e) => {
        const uGroup = document.getElementById('content-url-group');
        if (uGroup) e.target.value === 'file' ? uGroup.classList.remove('hidden') : uGroup.classList.add('hidden');
    });

    // Curriculum topics list cache for Step 2 Review
    let activeIngestingModuleId = null;
    let currentReviewedTopics = [];

    window.toggleSelectAllTopics = function(masterCheckbox) {
        const checkboxes = document.querySelectorAll('.topic-check');
        checkboxes.forEach(cb => cb.checked = masterCheckbox.checked);
    };

    window.mergeCheckedTopics = function() {
        const checkedBoxes = document.querySelectorAll('.topic-check:checked');
        if (checkedBoxes.length < 2) {
            utils.showToast('Please select at least two topics to merge.', 'warning');
            return;
        }

        const indices = Array.from(checkedBoxes).map(cb => parseInt(cb.dataset.index));
        indices.sort((a, b) => b - a); // sort descending to delete without messing indices

        // Merge into the first selected topic
        const targetIdx = indices[indices.length - 1];
        const targetTopic = currentReviewedTopics[targetIdx];

        // Combine others
        const mergedTitles = [];
        for (let i = 0; i < indices.length - 1; i++) {
            const idx = indices[i];
            const t = currentReviewedTopics[idx];
            mergedTitles.push(t.title);
            
            // Add hours
            targetTopic.estimatedHours += (t.estimatedHours || 0);
            // Append summaries
            targetTopic.summary += ` | Merged content: ${t.summary}`;
            
            // Merge prerequisites
            if (Array.isArray(t.prerequisites)) {
                targetTopic.prerequisites = [...new Set([...(targetTopic.prerequisites || []), ...t.prerequisites])];
            }
            
            // Remove the merged topic
            currentReviewedTopics.splice(idx, 1);
        }

        // Clean up self-references in prerequisites
        targetTopic.prerequisites = (targetTopic.prerequisites || []).filter(p => p !== targetTopic.title && !mergedTitles.includes(p));

        utils.showToast(`Merged ${checkedBoxes.length} topics successfully!`, 'success');
        renderCurriculumReviewTable();
    };

    window.deleteCheckedTopics = function() {
        const checkedBoxes = document.querySelectorAll('.topic-check:checked');
        if (checkedBoxes.length === 0) {
            utils.showToast('Please select at least one topic to delete.', 'warning');
            return;
        }

        if (!confirm(`Are you sure you want to delete these ${checkedBoxes.length} topics?`)) return;

        const indices = Array.from(checkedBoxes).map(cb => parseInt(cb.dataset.index));
        indices.sort((a, b) => b - a);

        indices.forEach(idx => {
            currentReviewedTopics.splice(idx, 1);
        });

        utils.showToast('Selected topics deleted.', 'success');
        renderCurriculumReviewTable();
    };

    function renderCurriculumReviewTable() {
        const tbody = document.getElementById('curriculum-review-tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        if (currentReviewedTopics.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="padding:15px; color:var(--text-muted);">No topics in curriculum. Add or re-ingest syllabus.</td></tr>';
            return;
        }

        currentReviewedTopics.forEach((topic, idx) => {
            const prereqs = Array.isArray(topic.prerequisites) ? topic.prerequisites.join(', ') : '';
            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid var(--border);">
                    <td style="padding:10px;"><input type="checkbox" class="topic-check" data-index="${idx}"></td>
                    <td style="padding:10px;"><input type="text" value="${topic.title || ''}" onchange="updateReviewedTopicField(${idx}, 'title', this.value)" style="border:none; background:transparent; font-size:inherit; font-family:inherit; width:100%; color:var(--text-main); font-weight:600;"></td>
                    <td style="padding:10px;"><input type="number" value="${topic.estimatedHours || 2}" min="1" max="24" onchange="updateReviewedTopicField(${idx}, 'estimatedHours', this.value)" style="border:none; background:transparent; font-size:inherit; font-family:inherit; width:100%; color:var(--text-main);"></td>
                    <td style="padding:10px;"><input type="number" value="${topic.difficulty || 1}" min="1" max="5" onchange="updateReviewedTopicField(${idx}, 'difficulty', this.value)" style="border:none; background:transparent; font-size:inherit; font-family:inherit; width:100%; color:var(--text-main);"></td>
                    <td style="padding:10px;"><input type="text" value="${prereqs}" onchange="updateReviewedTopicField(${idx}, 'prerequisites', this.value)" style="border:none; background:transparent; font-size:inherit; font-family:inherit; width:100%; color:var(--text-muted);" placeholder="None"></td>
                </tr>
            `;
        });
    }

    window.updateReviewedTopicField = function(idx, field, value) {
        if (!currentReviewedTopics[idx]) return;
        if (field === 'estimatedHours' || field === 'difficulty') {
            currentReviewedTopics[idx][field] = parseInt(value) || 1;
        } else if (field === 'prerequisites') {
            currentReviewedTopics[idx][field] = value.split(',').map(s => s.trim()).filter(Boolean);
        } else {
            currentReviewedTopics[idx][field] = value;
        }
    };

    window.generateSkeletonPlanningSession = async function() {
        const totalHours = document.getElementById('total-hours').value;
        const checkboxes = document.querySelectorAll('input[name="allowed-durations"]:checked');
        const allowedDurations = Array.from(checkboxes).map(cb => parseFloat(cb.value));

        try {
            showLoader(true);
            // Step 1: Save manually reviewed curriculum structure to database
            await api.saveCurriculum(activeIngestingModuleId, currentReviewedTopics);

            // Step 2: Request AI planner skeleton session planning using topics
            await api.generateSkeleton({
                moduleId: activeIngestingModuleId,
                totalHours: parseFloat(totalHours),
                allowedDurations
            });

            utils.showToast('Skeleton session plan generated successfully!', 'success');
            
            // Hide review card, show active planning skeletons sessions
            document.getElementById('planner-curriculum-review-card').classList.add('hidden');
            const el = document.getElementById('loadingSpinner');
            console.log(el);

            window.fetchPlanningSessions();
        } catch (error) {
            console.error('Error generating skeleton planning:', error);
            utils.showToast(error.message || 'Failed to generate skeleton planning.', 'error');
        } finally {
            showLoader(false);
        }
    };

    // Polling function for curriculum ingestion progress
    let ingestionInterval = null;
    function pollIngestionStatus(moduleId) {
        if (ingestionInterval) clearInterval(ingestionInterval);

        ingestionInterval = setInterval(async () => {
            try {
                const statusData = await api.getIngestionStatus(moduleId);
                const progressPct = statusData.progress || 0;
                
                // Update bar and progress percentage stats
                const bar = document.getElementById('ingestion-progress-bar');
                const stats = document.getElementById('ingestion-progress-stats');
                if (bar) bar.style.width = `${progressPct}%`;
                if (stats) stats.textContent = `${progressPct}%`;

                // Render steps checklist classes
                updateChecklistSteps(statusData.status);

                if (statusData.status === 'completed') {
                    clearInterval(ingestionInterval);
                    utils.showToast('Syllabus chunk analysis & consolidation complete!', 'success');

                    // Transition left panels: Ingestion widget hidden -> Curriculum Review unhidden
                    document.getElementById('planner-ingestion-progress-card').classList.add('hidden');
                    document.getElementById('planner-curriculum-review-card').classList.remove('hidden');

                    // Save active reviewed curriculum
                    activeIngestingModuleId = moduleId;
                    currentReviewedTopics = statusData.extractedTopics || [];
                    renderCurriculumReviewTable();
                } else if (statusData.status === 'failed') {
                    clearInterval(ingestionInterval);
                    utils.showToast('Syllabus ingestion failed in background.', 'error');
                    
                    document.getElementById('planner-ingestion-progress-card').classList.add('hidden');
                    document.getElementById('planner-creator-card').classList.remove('hidden');
                }
            } catch (err) {
                console.error("Ingestion status query failed:", err);
            }
        }, 1500);
    }

    function updateChecklistSteps(status) {
        const steps = ['prog-step-1', 'prog-step-2', 'prog-step-3', 'prog-step-4', 'prog-step-5'];
        const stepLabels = [
            'Uploading PDF syllabus',
            'Extracting raw text',
            'Splitting text into chunks',
            'Analyzing syllabus chunk-by-chunk',
            'Consolidating topics & deduplicating'
        ];
        const currentIdx = ['extracting', 'chunking', 'analyzing', 'consolidating', 'completed'].indexOf(status);

        steps.forEach((stepId, idx) => {
            const el = document.getElementById(stepId);
            if (!el) return;

            const label = stepLabels[idx];
            if (idx < currentIdx) {
                el.innerHTML = `🟢 <span style="text-decoration:line-through; color:var(--text-muted);">${label}</span>`;
                el.className = 'prog-step text-muted';
            } else if (idx === currentIdx) {
                el.innerHTML = `⚡ <strong>${label} (processing...)</strong>`;
                el.className = 'prog-step text-main';
            } else {
                el.innerHTML = `🔘 <span>${label}</span>`;
                el.className = 'prog-step text-muted';
            }
        });
    }

    bind('create-session-form', 'submit', async (e) => {
        e.preventDefault();
        const moduleId = document.getElementById('planner-module-id').value;
        if (!moduleId) {
            utils.showToast('Please select a module.', 'warning');
            return;
        }
        const totalHours = document.getElementById('total-hours').value;
        const checkboxes = document.querySelectorAll('input[name="allowed-durations"]:checked');
        const allowedDurations = Array.from(checkboxes).map(cb => parseFloat(cb.value));

        if (allowedDurations.length !== 2) {
            utils.showToast('Please select exactly two allowed durations.', 'warning');
            return;
        }

        const fileInput = document.getElementById('planner-module-file');
        let fileData = null;
        let fileMimeType = null;

        if (fileInput && fileInput.files[0]) {
            const file = fileInput.files[0];
            fileMimeType = file.type;
            
            try {
                fileData = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const result = reader.result;
                        const base64 = result.split(',')[1];
                        resolve(base64);
                    };
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
            } catch (err) {
                console.error("File reading error:", err);
                utils.showToast('Failed to read uploaded file.', 'error');
                return;
            }
        }

        try {
            showLoader(true);
            
            // Trigger asynchronous ingestion
            await api.startIngestion({ moduleId, fileData, fileMimeType });
            
            utils.showToast('Syllabus ingestion started! Tracking progress...', 'info');

            // Hide generation form, show progressive status list
            document.getElementById('planner-creator-card').classList.add('hidden');
            document.getElementById('planner-ingestion-progress-card').classList.remove('hidden');

            pollIngestionStatus(moduleId);
        } catch (error) {
            console.error('Error starting ingestion:', error);
            utils.showToast(error.message || 'Failed to start syllabus ingestion.', 'error');
        } finally {
            showLoader(false);
        }
    });

    // AI Planner Bindings
    bind('workspace-btn-validate', 'click', async () => {
        if (!activePlannerSessionId || !activeSeance) return;
        try {
            showLoader(true);
            await api.validateSeance(activePlannerSessionId, activeSeance.seanceNumber);
            utils.showToast('Seance validated successfully!', 'success');
            
            // Re-fetch sessions to update UI
            await window.fetchPlanningSessions();
        } catch (error) {
            console.error('Error validating seance:', error);
            utils.showToast('Failed to validate seance.', 'error');
        } finally {
            showLoader(false);
        }
    });

    bind('workspace-btn-redo', 'click', () => {
        if (!activePlannerSessionId || !activeSeance) return;
        document.getElementById('planner-redo-modal').classList.remove('hidden');
    });

    bind('form-redo-seance', 'submit', async (e) => {
        e.preventDefault();
        if (!activePlannerSessionId || !activeSeance) return;
        const comment = document.getElementById('input-redo-comment').value;
        if (!comment) return;

        try {
            showLoader(true);
            const newSeance = await api.redoSeance(activePlannerSessionId, activeSeance.seanceNumber, comment);
            window.closeRedoModal();
            utils.showToast('Seance regenerated successfully!', 'success');
            
            // Re-fetch sessions to update UI silently
            await window.fetchPlanningSessions();
        } catch (error) {
            console.error('Error regenerating seance:', error);
            utils.showToast('Failed to regenerate seance.', 'error');
        } finally {
            showLoader(false);
        }
    });

    bind('btn-export-pdf', 'click', () => {
        window.print();
    });

    bind('form-profile-update', 'submit', async (e) => {
        e.preventDefault();
        const saveSpinner = document.getElementById('prof-save-spinner');
        if (saveSpinner) saveSpinner.classList.remove('hidden');
        
        const payload = {
            photoUrl: document.getElementById('prof-photo-url-input').value.trim(),
            firstName: document.getElementById('prof-first-name').value.trim(),
            lastName: document.getElementById('prof-last-name').value.trim(),
            gender: document.getElementById('prof-gender').value,
            birthDate: document.getElementById('prof-birth-date').value || null,
            phone: document.getElementById('prof-phone').value.trim(),
            address: document.getElementById('prof-address').value.trim(),
            bio: document.getElementById('prof-bio').value.trim(),
        };
        
        if (state.profile && state.profile.role === 'student') {
            payload.studentCode = document.getElementById('prof-student-code').value.trim();
            payload.parentName = document.getElementById('prof-parent-name').value.trim();
            payload.parentPhone = document.getElementById('prof-parent-phone').value.trim();
            payload.emergencyContact = document.getElementById('prof-emergency-contact').value.trim();
        } else if (state.profile && state.profile.role === 'teacher') {
            payload.teacherCode = document.getElementById('prof-teacher-code').value.trim();
            payload.specialization = document.getElementById('prof-specialization').value.trim();
            payload.qualification = document.getElementById('prof-qualification').value.trim();
            payload.experienceYears = parseInt(document.getElementById('prof-experience-years').value) || 0;
        } else if (state.profile && state.profile.role === 'school') {
            payload.logoUrl = document.getElementById('prof-school-logo').value.trim();
            payload.schoolName = document.getElementById('prof-school-name').value.trim();
            payload.schoolEmail = document.getElementById('prof-school-email').value.trim();
            payload.schoolPhone = document.getElementById('prof-school-phone').value.trim();
            payload.website = document.getElementById('prof-school-website').value.trim();
            payload.city = document.getElementById('prof-school-city').value.trim();
            payload.country = document.getElementById('prof-school-country').value.trim();
            payload.description = document.getElementById('prof-school-desc').value.trim();
            payload.schoolAddress = document.getElementById('prof-school-address').value.trim();
        }
        
        try {
            const updatedProfile = await api.updateProfile(payload);
            state.profile = updatedProfile;
            renderUserProfile();
            utils.showToast('✅ Profile saved successfully!', 'success');
        } catch (error) {
            console.error('Error saving profile:', error);
        } finally {
            if (saveSpinner) saveSpinner.classList.add('hidden');
        }
    });

    bind('prof-photo-file-input', 'change', async (e) => {
        if (!e.target.files || e.target.files.length === 0) return;
        const file = e.target.files[0];
        
        const formData = new FormData();
        formData.append('file', file);
        
        try {
            utils.showToast('Uploading photo...', 'info');
            const res = await api.uploadAvatar(formData);
            
            // Set URL to both input and local photo source
            const photoInput = document.getElementById('prof-photo-url-input');
            if (photoInput) photoInput.value = res.url;
            
            // If school admin, also update the logo url field so they can save it
            const logoInput = document.getElementById('prof-school-logo');
            if (logoInput) logoInput.value = res.url;
            
            // Update preview
            const img = document.getElementById('prof-avatar-img');
            const placeholder = document.getElementById('prof-avatar-placeholder');
            const navImg = document.getElementById('nav-avatar-img');
            const navText = document.getElementById('nav-avatar-text');
            
            if (img && placeholder) {
                img.src = res.url;
                img.classList.remove('hidden');
                placeholder.classList.add('hidden');
            }
            if (navImg && navText) {
                navImg.src = res.url;
                navImg.classList.remove('hidden');
                navText.classList.add('hidden');
            }
            
            utils.showToast('Photo uploaded! Click "Save" to finalize.', 'success');
        } catch (err) {
            console.error('Upload avatar error:', err);
        }
    });
}

function renderStudentProfile() {
    // Keep as a fallback noop; we render with renderUserProfile() now
}

function renderUserProfile() {
    if (!state.profile) return;

    // Sidebar fields
    const img = document.getElementById('prof-avatar-img');
    const placeholder = document.getElementById('prof-avatar-placeholder');
    const navImg = document.getElementById('nav-avatar-img');
    const navText = document.getElementById('nav-avatar-text');
    if (img && placeholder) {
        if (state.profile.photoUrl) {
            img.src = state.profile.photoUrl;
            img.classList.remove('hidden');
            placeholder.classList.add('hidden');
            if (navImg && navText) {
                navImg.src = state.profile.photoUrl;
                navImg.classList.remove('hidden');
                navText.classList.add('hidden');
            }
        } else {
            img.classList.add('hidden');
            placeholder.classList.remove('hidden');
            placeholder.textContent = state.profile.name ? state.profile.name.charAt(0).toUpperCase() : 'U';
            if (navImg && navText) {
                navImg.classList.add('hidden');
                navText.classList.remove('hidden');
                navText.textContent = state.profile.name ? state.profile.name.charAt(0).toUpperCase() : 'U';
            }
        }
    }

    const safeSetText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text || '';
    };

    safeSetText('prof-sidebar-name-h', state.profile.name);
    safeSetText('prof-sidebar-email-p', state.profile.email);
    safeSetText('prof-sidebar-id-p', state.profile._id || state.profile.id);

    const badge = document.getElementById('prof-role-badge');
    if (badge) {
        badge.textContent = state.profile.role;
        badge.className = `profile-sidebar-badge ${state.profile.role}`;
    }

    // Input fields (Personal Details)
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
    };

    setVal('prof-photo-url-input', state.profile.photoUrl);
    setVal('prof-first-name', state.profile.firstName);
    setVal('prof-last-name', state.profile.lastName);
    setVal('prof-gender', state.profile.gender);
    if (state.profile.birthDate) {
        setVal('prof-birth-date', state.profile.birthDate.split('T')[0]);
    } else {
        setVal('prof-birth-date', '');
    }
    setVal('prof-phone', state.profile.phone);
    setVal('prof-address', state.profile.address);
    setVal('prof-bio', state.profile.bio);

    // Hide all academic groups first
    const studentGroup = document.getElementById('prof-group-student');
    const teacherGroup = document.getElementById('prof-group-teacher');
    const schoolGroup = document.getElementById('prof-group-school');
    if (studentGroup) studentGroup.classList.add('hidden');
    if (teacherGroup) teacherGroup.classList.add('hidden');
    if (schoolGroup) schoolGroup.classList.add('hidden');

    const statsContainer = document.getElementById('prof-stats-container');
    if (statsContainer) statsContainer.innerHTML = '';

    if (state.profile.role === 'student') {
        if (studentGroup) studentGroup.classList.remove('hidden');
        setVal('prof-student-code', state.profile.studentCode);
        setVal('prof-parent-name', state.profile.parentName);
        setVal('prof-parent-phone', state.profile.parentPhone);
        setVal('prof-emergency-contact', state.profile.emergencyContact);

        safeSetText('prof-acad-group-name', state.profile.groupId?.name || 'Not Assigned');
        safeSetText('prof-acad-filiere-name', state.profile.groupId?.filiereId?.name || 'Not Assigned');

        // Render Stats
        if (statsContainer && state.profile.stats) {
            statsContainer.innerHTML = `
                <div class="profile-stat-card">
                    <div class="profile-stat-num">${state.profile.stats.lessonsCount || 0}</div>
                    <div class="profile-stat-title">Lessons</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--secondary);">
                    <div class="profile-stat-num">${state.profile.stats.homeworksCount || 0}</div>
                    <div class="profile-stat-title">Homeworks</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--accent);">
                    <div class="profile-stat-num">${state.profile.stats.examsCount || 0}</div>
                    <div class="profile-stat-title">Upcoming Exams</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--success);">
                    <div class="profile-stat-num">${state.profile.stats.resourcesCount || 0}</div>
                    <div class="profile-stat-title">Curriculum Resources</div>
                </div>
            `;
        }
    } else if (state.profile.role === 'teacher') {
        if (teacherGroup) teacherGroup.classList.remove('hidden');
        setVal('prof-teacher-code', state.profile.teacherCode);
        setVal('prof-specialization', state.profile.specialization);
        setVal('prof-qualification', state.profile.qualification);
        setVal('prof-experience-years', state.profile.experienceYears);

        // Modules taught
        const modulesList = document.getElementById('prof-teacher-modules-list');
        if (modulesList) {
            modulesList.innerHTML = '';
            if (state.profile.modules && state.profile.modules.length > 0) {
                state.profile.modules.forEach(m => {
                    modulesList.innerHTML += `<li>${m.name}</li>`;
                });
            } else {
                modulesList.innerHTML = '<li class="text-muted">No modules assigned</li>';
            }
        }

        // Groups managed
        const groupsList = document.getElementById('prof-teacher-groups-list');
        if (groupsList) {
            groupsList.innerHTML = '';
            if (state.profile.groups && state.profile.groups.length > 0) {
                state.profile.groups.forEach(g => {
                    groupsList.innerHTML += `<li>${g.name}</li>`;
                });
            } else {
                groupsList.innerHTML = '<li class="text-muted">No groups managed</li>';
            }
        }

        // Render Stats
        if (statsContainer && state.profile.stats) {
            statsContainer.innerHTML = `
                <div class="profile-stat-card">
                    <div class="profile-stat-num">${state.profile.stats.assignmentsCount || 0}</div>
                    <div class="profile-stat-title">Assignments</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--accent);">
                    <div class="profile-stat-num">${state.profile.stats.modulesCount || 0}</div>
                    <div class="profile-stat-title">Modules</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--success);">
                    <div class="profile-stat-num">${state.profile.stats.groupsCount || 0}</div>
                    <div class="profile-stat-title">Groups</div>
                </div>
            `;
        }
    } else if (state.profile.role === 'school') {
        if (schoolGroup) schoolGroup.classList.remove('hidden');
        if (state.profile.school) {
            setVal('prof-school-logo', state.profile.school.logoUrl);
            setVal('prof-school-name', state.profile.school.name);
            setVal('prof-school-email', state.profile.school.email);
            setVal('prof-school-phone', state.profile.school.phone);
            setVal('prof-school-website', state.profile.school.website);
            setVal('prof-school-city', state.profile.school.city);
            setVal('prof-school-country', state.profile.school.country);
            setVal('prof-school-desc', state.profile.school.description);
            setVal('prof-school-address', state.profile.school.address);

            // If photoUrl of user is empty, show school logo in preview
            if (!state.profile.photoUrl && state.profile.school.logoUrl && img && placeholder) {
                img.src = state.profile.school.logoUrl;
                img.classList.remove('hidden');
                placeholder.classList.add('hidden');
            }
        }

        // Render Stats
        if (statsContainer && state.profile.stats) {
            statsContainer.innerHTML = `
                <div class="profile-stat-card">
                    <div class="profile-stat-num">${state.profile.stats.teachersCount || 0}</div>
                    <div class="profile-stat-title">Teachers</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--secondary);">
                    <div class="profile-stat-num">${state.profile.stats.studentsCount || 0}</div>
                    <div class="profile-stat-title">Students</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--accent);">
                    <div class="profile-stat-num">${state.profile.stats.filieresCount || 0}</div>
                    <div class="profile-stat-title">Filieres</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--success);">
                    <div class="profile-stat-num">${state.profile.stats.groupsCount || 0}</div>
                    <div class="profile-stat-title">Groups</div>
                </div>
                <div class="profile-stat-card" style="border-top: 3px solid var(--primary);">
                    <div class="profile-stat-num">${state.profile.stats.modulesCount || 0}</div>
                    <div class="profile-stat-title">Modules</div>
                </div>
            `;
        }
    }
}

window.switchProfileTab = function(event, tabId) {
    if (event) event.preventDefault();
    
    // Hide all tab contents
    document.querySelectorAll('.profile-tab-content').forEach(c => c.classList.remove('active'));
    
    // Deactivate all tab buttons
    document.querySelectorAll('.profile-tab-btn').forEach(b => b.classList.remove('active'));
    
    // Show current tab content
    const content = document.getElementById(tabId);
    if (content) content.classList.add('active');
    
    // Activate clicked button
    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    } else {
        const btn = document.querySelector(`.profile-tab-btn[data-tab="${tabId}"]`);
        if (btn) btn.classList.add('active');
    }
};

window.handleCompleteTask = async function(id) {
    if(!confirm("Mark complete?")) return;
    try {
        await api.completeTask(id);
        await refreshDashboardData();
    } catch(err) {}
};

// -------------------------------------------------------
// STUDENT: Homework Submit Modal
// -------------------------------------------------------

window.toggleSubmitType = function(type) {
    const fileGrp = document.getElementById('shw-file-group');
    const linkGrp = document.getElementById('shw-link-group');
    if (type === 'file') {
        fileGrp.classList.remove('hidden');
        linkGrp.classList.add('hidden');
    } else {
        fileGrp.classList.add('hidden');
        linkGrp.classList.remove('hidden');
    }
};

window.openSubmitModal = async function(homeworkId, title, deadline) {
    // Reset form
    const form = document.getElementById('form-submit-hw');
    if (form) form.reset();
    window.toggleSubmitType('file');

    document.getElementById('submit-hw-id').value = homeworkId;
    document.getElementById('submit-hw-title').textContent = title;
    document.getElementById('submit-hw-deadline').textContent = `Due: ${deadline}`;

    // Check for existing submission
    const alreadyDiv = document.getElementById('submit-hw-already');
    const existingLink = document.getElementById('submit-hw-existing-link');
    alreadyDiv.classList.add('hidden');
    existingLink.textContent = '';

    try {
        const existing = await api.getMySubmission(homeworkId);
        if (existing && existing.fileUrl) {
            alreadyDiv.classList.remove('hidden');
            existingLink.innerHTML = `You already submitted: <a href="${existing.fileUrl}" target="_blank" style="color:var(--primary); font-weight:600;">View File</a>. You can resubmit below to replace it.`;
        }
    } catch(e) {}

    document.getElementById('submit-hw-modal').classList.remove('hidden');
};

window.closeSubmitModal = function() {
    document.getElementById('submit-hw-modal').classList.add('hidden');
};

// Bind submit form
document.addEventListener('DOMContentLoaded', () => {
    const subForm = document.getElementById('form-submit-hw');
    if (subForm) {
        subForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const homeworkId = document.getElementById('submit-hw-id').value;
            const type = document.querySelector('input[name="shw-type"]:checked').value;
            const comment = document.getElementById('shw-comment').value;

            const formData = new FormData();
            formData.append('comment', comment);

            if (type === 'file') {
                const fileInput = document.getElementById('shw-file');
                if (!fileInput.files[0]) {
                    utils.showToast('Please select a file to upload.', 'error');
                    return;
                }
                formData.append('file', fileInput.files[0]);
            } else {
                const link = document.getElementById('shw-link').value.trim();
                if (!link) {
                    utils.showToast('Please enter a valid URL.', 'error');
                    return;
                }
                formData.append('fileUrl', link);
            }

            try {
                showLoader(true);
                await api.submitHomework(homeworkId, formData);
                utils.showToast('✅ Submission sent successfully!', 'success');
                closeSubmitModal();
            } catch(err) {
                // error shown by api.request
            } finally {
                showLoader(false);
            }
        });
    }
});

// -------------------------------------------------------
// TEACHER: View Submissions Modal
// -------------------------------------------------------

window.openSubmissionsModal = async function(homeworkId, title) {
    document.getElementById('view-sub-hw-title').textContent = title;
    document.getElementById('view-sub-hw-meta').textContent = 'Loading submissions...';
    document.getElementById('view-sub-count').innerHTML = '';
    document.getElementById('list-submissions').innerHTML = '';
    document.getElementById('view-submissions-modal').classList.remove('hidden');

    try {
        const { homework, submissions } = await api.getHomeworkSubmissions(homeworkId);
        const deadline = new Date(homework.deadline).toLocaleString();
        const isExpired = new Date() > new Date(homework.deadline);

        document.getElementById('view-sub-hw-meta').textContent =
            `Group: ${homework.groupId?.name} | Module: ${homework.moduleId?.name} | Due: ${deadline}`;

        document.getElementById('view-sub-count').innerHTML = `
            <div style="display:flex; gap:1rem; flex-wrap:wrap;">
                <div style="background:var(--surface-hover); padding:0.75rem 1.25rem; border-radius:var(--radius-md); border-left:4px solid var(--primary);">
                    <span style="font-size:1.4rem; font-weight:700; color:var(--primary);">${submissions.length}</span>
                    <span style="font-size:0.8rem; color:var(--text-muted); display:block;">Submissions Received</span>
                </div>
                <div style="background:var(--surface-hover); padding:0.75rem 1.25rem; border-radius:var(--radius-md); border-left:4px solid ${isExpired ? 'var(--danger)' : 'var(--success)'};"> 
                    <span style="font-size:1rem; font-weight:700; color:${isExpired ? 'var(--danger)' : 'var(--success)'};">${ isExpired ? '🔴 CLOSED' : '🟢 OPEN' }</span>
                    <span style="font-size:0.8rem; color:var(--text-muted); display:block;">Status</span>
                </div>
            </div>
        `;

        const list = document.getElementById('list-submissions');
        if (submissions.length === 0) {
            list.innerHTML = '<div class="empty-state">No submissions yet.</div>';
            return;
        }

        list.innerHTML = '';
        submissions.forEach((sub, idx) => {
            const submittedAt = new Date(sub.createdAt).toLocaleString();
            list.innerHTML += `
                <li class="card" style="margin-bottom: 0.75rem;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:0.75rem;">
                        <div>
                            <div style="display:flex; align-items:center; gap:0.75rem; margin-bottom:0.5rem;">
                                <div class="avatar" style="width:36px; height:36px; font-size:0.9rem; background:var(--primary);">${sub.studentId.name.charAt(0).toUpperCase()}</div>
                                <div>
                                    <strong>${sub.studentId.name}</strong>
                                    <br><small class="text-muted">${sub.studentId.email}</small>
                                </div>
                            </div>
                            ${sub.comment ? `<p style="font-size:0.85rem; color:var(--text-muted); margin-top:0.5rem; font-style:italic;">"${sub.comment}"</p>` : ''}
                            <p style="font-size:0.75rem; color:var(--text-muted); margin-top:0.5rem;">Submitted: ${submittedAt}</p>
                        </div>
                        <a href="${sub.fileUrl}" target="_blank" class="btn btn-primary btn-small" style="white-space:nowrap;">📥 Download</a>
                    </div>
                </li>
            `;
        });
    } catch(err) {
        document.getElementById('view-sub-hw-meta').textContent = 'Failed to load submissions.';
    }
};

window.closeSubmissionsModal = function() {
    document.getElementById('view-submissions-modal').classList.add('hidden');
};

// -------------------------------------------------------
// TEACHER: AI Planner Integration
// -------------------------------------------------------

let activePlannerSessionId = null;
let activeSeance = null;
let activeSessionData = null;

window.fetchPlanningSessions = async function() {
    try {
        const sessions = await api.getPlanningSessions();
        const historyList = document.getElementById('planner-history-list');
        if (!historyList) return;
        
        historyList.innerHTML = '';
        if (!Array.isArray(sessions) || sessions.length === 0) {
            historyList.innerHTML = '<li class="empty-state">No planning history.</li>';
            return;
        }

        sessions.forEach(session => {
            const listItem = document.createElement('li');
            listItem.className = 'session-card';
            listItem.style.cursor = 'pointer';
            listItem.style.padding = '12px';
            listItem.style.border = '1px solid var(--border)';
            listItem.style.marginBottom = '8px';
            listItem.style.borderRadius = 'var(--planner-radius-md)';
            
            const createdAt = new Date(session.createdAt).toLocaleDateString();
            const totalH = session.totalHours || '?';
            
            // Calculate progress
            const totalSeances = session.generatedPlan?.sessions?.length || 0;
            const validated = session.validatedSessions?.length || 0;
            
            let modName = 'Unknown Module';
            if (session.moduleId) {
                if (typeof session.moduleId === 'object' && session.moduleId.name) {
                    modName = session.moduleId.name;
                } else {
                    const found = state.modules?.find(m => m._id === session.moduleId);
                    if (found) modName = found.name;
                    else {
                        // find in unique modules of teacher
                        state.teacherGroups?.forEach(item => {
                            const fm = item.modules.find(m => m._id === session.moduleId);
                            if (fm) modName = fm.name;
                        });
                    }
                }
            }

            listItem.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <strong style="display:block; color:var(--primary); font-size:0.95rem;">${modName} (${totalH}h)</strong>
                        <small class="text-muted">Generated: ${createdAt}</small>
                    </div>
                    <span class="badge ${validated === totalSeances && totalSeances > 0 ? 'badge-completed' : 'badge-pending'}">
                        ${validated}/${totalSeances} Val
                    </span>
                </div>
            `;
            listItem.onclick = () => loadPlannerSession(session, modName);
            historyList.appendChild(listItem);
        });

        // Automatically load the latest session if available and none is active
        if (sessions.length > 0 && !activePlannerSessionId) {
            loadPlannerSession(sessions[0]);
        } else if (activePlannerSessionId) {
            const updated = sessions.find(s => s._id === activePlannerSessionId);
            if (updated) {
                const isSameSeanceOpen = activeSeance?.seanceNumber;
                loadPlannerSession(updated);
                if (isSameSeanceOpen) {
                    const newSeance = updated.generatedPlan?.sessions?.find(s => s.seanceNumber === isSameSeanceOpen);
                    if (newSeance) openSessionDetail(newSeance);
                }
            }
        }
    } catch (error) {
        console.error('Error fetching planning sessions:', error);
    }
};

window.loadPlannerSession = async function(session, modNamePassed) {
    activePlannerSessionId = session._id;

    let modName = modNamePassed || 'Module Plan';
    if (!modNamePassed && session.moduleId && typeof session.moduleId === 'object' && session.moduleId.name) {
        modName = session.moduleId.name;
    }

    // Fetch full session (including generatedPlan) from the API
    try {
        showLoader(true);
        const fullSession = await api.request(`/ai-planner/sessions/${session._id}`);
        activeSessionData = fullSession;
    } catch (e) {
        activeSessionData = session; // fallback
    } finally {
        showLoader(false);
    }

    activeSeance = null; // reset active seance

    document.getElementById('planner-active-module-title').textContent = `${modName} - Total: ${activeSessionData.totalHours}h`;
    document.getElementById('btn-export-pdf').classList.remove('hidden');
    
    // hide right workspace
    document.getElementById('planner-workspace-empty').classList.remove('hidden');
    document.getElementById('planner-workspace-lazy-generate').classList.add('hidden');
    document.getElementById('planner-workspace-content').classList.add('hidden');
    
    const sessions = activeSessionData.generatedPlan?.sessions || [];
    const validated = activeSessionData.validatedSessions || [];
    
    // Update progress widget
    const progWidget = document.getElementById('planner-progress-widget');
    const progStats = document.getElementById('planner-progress-stats');
    const progBar = document.getElementById('planner-progress-bar');
    
    progWidget.classList.remove('hidden');
    const validatedHours = sessions.reduce((acc, s) => acc + (validated.includes(s.seanceNumber) ? s.duration : 0), 0);
    const progressPct = sessions.length ? Math.round((validated.length / sessions.length) * 100) : 0;
    
    progStats.textContent = `Validated: ${validated.length}/${sessions.length} (${validatedHours}h / ${activeSessionData.totalHours}h)`;
    progBar.style.width = `${progressPct}%`;
    if (progressPct === 100) progBar.style.background = 'var(--success)';
    else progBar.style.background = 'var(--warning)';

    // Render left list
    const list = document.getElementById('session-list');
    list.innerHTML = '';
    
    sessions.forEach((s) => {
        const isValidated = validated.includes(s.seanceNumber);
        const hasDetails = s.hasContent !== false; // default true for legacy compatibility
        const detailBadge = hasDetails ? '' : '<span class="planner-badge" style="font-size:0.6rem; padding:0.1rem 0.3rem; background:rgba(0,0,0,0.05); color:var(--text-muted); border:1px solid var(--border);">Skeleton</span>';
        
        const li = document.createElement('li');
        li.className = 'session-card';
        li.style.cursor = 'pointer';
        li.style.padding = '12px';
        li.style.border = '1px solid var(--border)';
        li.style.marginBottom = '8px';
        li.style.borderRadius = 'var(--planner-radius-md)';
        if (isValidated) li.style.borderLeft = '4px solid var(--success)';
        
        li.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">
                        <span class="planner-badge" style="font-size:0.7rem; margin-bottom:0; display:inline-block;">Session ${s.seanceNumber}</span>
                        ${detailBadge}
                    </div>
                    <strong style="display:block; font-size:0.9rem;">${s.title}</strong>
                    <small class="text-muted">${s.duration}h</small>
                </div>
                ${isValidated ? '<span style="color:var(--success);">✅</span>' : ''}
            </div>
        `;
        li.onclick = () => openSessionDetail(s);
        list.appendChild(li);
    });
};

window.generateDetailedSessionContent = async function() {
    if (!activePlannerSessionId || !activeSeance) return;
    try {
        showLoader(true);
        const detailedSeance = await api.generateSessionContent(activePlannerSessionId, activeSeance.seanceNumber);
        utils.showToast(`Session ${activeSeance.seanceNumber} detailed content generated!`, 'success');
        
        // Update local active cache
        const sessions = activeSessionData.generatedPlan?.sessions || [];
        const idx = sessions.findIndex(s => s.seanceNumber === activeSeance.seanceNumber);
        if (idx !== -1) {
            sessions[idx] = detailedSeance;
        }

        // Silent refresh left list
        await window.fetchPlanningSessions();
        
        // Switch view to detailed content
        openSessionDetail(detailedSeance);
    } catch (err) {
        console.error("Lazy session content generation failed:", err);
        utils.showToast("Failed to generate detailed session content.", "error");
    } finally {
        showLoader(false);
    }
};

window.openSessionDetail = function(seance) {
    activeSeance = seance;
    
    document.getElementById('planner-workspace-empty').classList.add('hidden');
    
    const hasDetails = seance.hasContent !== false; // default true for legacy compatibility
    const lazyGenDiv = document.getElementById('planner-workspace-lazy-generate');
    const contentDiv = document.getElementById('planner-workspace-content');

    if (!hasDetails) {
        lazyGenDiv.classList.remove('hidden');
        contentDiv.classList.add('hidden');
        document.getElementById('lazy-session-title').textContent = `Content Generator: ${seance.title}`;
        return;
    }

    lazyGenDiv.classList.add('hidden');
    contentDiv.classList.remove('hidden');
    
    document.getElementById('workspace-session-number-badge').textContent = `Session ${seance.seanceNumber}`;
    document.getElementById('workspace-session-title').textContent = seance.title;
    document.getElementById('workspace-session-duration').textContent = `Duration: ${seance.duration}h`;
    
    const isValidated = activeSessionData.validatedSessions?.includes(seance.seanceNumber);
    const valBtn = document.getElementById('workspace-btn-validate');
    if (isValidated) {
        valBtn.textContent = '✅ Validated';
        valBtn.disabled = true;
        valBtn.classList.remove('btn-accent');
        valBtn.classList.add('btn-outline');
    } else {
        valBtn.textContent = 'Validate Session';
        valBtn.disabled = false;
        valBtn.classList.add('btn-accent');
        valBtn.classList.remove('btn-outline');
    }

    // Populate fields
    const objectivesList = document.getElementById('workspace-objectives-list');
    objectivesList.innerHTML = '';
    (seance.objectives || []).forEach(obj => {
        objectivesList.innerHTML += `<li style="margin-bottom:4px;">${obj}</li>`;
    });
    document.getElementById('input-objectives').value = (seance.objectives || []).join('\\n');
    
    const conceptsTags = document.getElementById('workspace-concepts-tags');
    conceptsTags.innerHTML = '';
    (seance.concepts || []).forEach(c => {
        conceptsTags.innerHTML += `<span class="planner-badge" style="background:var(--surface); border:1px solid var(--border); box-shadow:none; color:var(--text-main); font-weight:500;">${c}</span>`;
    });
    document.getElementById('input-concepts').value = (seance.concepts || []).join(', ');
    
    const activitiesList = document.getElementById('workspace-activities-list');
    activitiesList.innerHTML = '';
    let activitiesText = '';
    (seance.activities || []).forEach(act => {
        const label = act.type ? `<strong>${act.type.toUpperCase()}</strong>: ` : '';
        const dur = act.duration ? ` <em>(${act.duration}h)</em>` : '';
        activitiesList.innerHTML += `<li style="margin-bottom:8px;">${label}${act.description}${dur}</li>`;
        activitiesText += `${act.type || 'Activity'}: ${act.description} (${act.duration || 0}h)\\n`;
    });
    document.getElementById('input-activities').value = activitiesText.trim();
    
    const resourcesList = document.getElementById('workspace-resources-list');
    resourcesList.innerHTML = '';
    (seance.resources || []).forEach(r => {
        resourcesList.innerHTML += `<li>🔗 ${r}</li>`;
    });
    document.getElementById('input-resources').value = (seance.resources || []).join(', ');
    
    // Ensure all edits are hidden
    ['objectives', 'concepts', 'activities', 'resources'].forEach(sec => {
        const v = document.getElementById(`view-${sec}`);
        const e = document.getElementById(`edit-${sec}`);
        if(v) v.classList.remove('hidden');
        if(e) e.classList.add('hidden');
    });
};

window.toggleSectionEdit = function(section) {
    const viewDiv = document.getElementById(`view-${section}`);
    const editDiv = document.getElementById(`edit-${section}`);
    
    if (viewDiv.classList.contains('hidden')) {
        viewDiv.classList.remove('hidden');
        editDiv.classList.add('hidden');
    } else {
        viewDiv.classList.add('hidden');
        editDiv.classList.remove('hidden');
    }
};

window.saveSectionEdit = async function(section) {
    if (!activePlannerSessionId || !activeSeance) return;
    
    showLoader(true);
    try {
        let updateData = {};
        
        if (section === 'objectives') {
            const lines = document.getElementById('input-objectives').value.split('\\n').map(l => l.trim()).filter(l => l);
            updateData.objectives = lines;
        } else if (section === 'concepts') {
            const parts = document.getElementById('input-concepts').value.split(',').map(p => p.trim()).filter(p => p);
            updateData.concepts = parts;
        } else if (section === 'activities') {
            const lines = document.getElementById('input-activities').value.split('\\n').map(l => l.trim()).filter(l => l);
            updateData.activities = lines.map(line => {
                let type = 'other', description = line, duration = 0;
                const colonIdx = line.indexOf(':');
                if (colonIdx !== -1) {
                    type = line.substring(0, colonIdx).trim().toLowerCase();
                    description = line.substring(colonIdx + 1).trim();
                }
                const match = description.match(/\\(([\\d\\.]+)h\\)$/);
                if (match) {
                    duration = parseFloat(match[1]);
                    description = description.replace(/\\([\\d\\.]+h\\)$/, '').trim();
                }
                return { type, description, duration };
            });
        } else if (section === 'resources') {
            const parts = document.getElementById('input-resources').value.split(',').map(p => p.trim()).filter(p => p);
            updateData.resources = parts;
        }
        
        const updatedSeance = await api.updateSeance(activePlannerSessionId, activeSeance.seanceNumber, updateData);
        Object.assign(activeSeance, updatedSeance);
        
        openSessionDetail(activeSeance);
        utils.showToast('Changes saved successfully!', 'success');
        
        // Refresh silently
        window.fetchPlanningSessions();
    } catch (err) {
        console.error('Update seance error:', err);
        utils.showToast('Failed to save changes.', 'error');
    } finally {
        showLoader(false);
    }
};

window.setRedoSuggestion = function(text) {
    const input = document.getElementById('input-redo-comment');
    if (input.value) {
        input.value += ', ' + text;
    } else {
        input.value = text;
    }
};

window.closeRedoModal = function() {
    document.getElementById('planner-redo-modal').classList.add('hidden');
    document.getElementById('input-redo-comment').value = '';
};

// --- STUDENT AI FEATURES FRONTEND LOGIC ---

let currentTutorModuleId = null;
let currentTutorModuleName = '';
let currentTutorTeacherName = '';
let currentHomeworkId = null;

// Chat histories stored in local state
let tutorChatHistory = {};
let generalChatHistory = [
    { role: 'ai', text: 'Hello! I am your general-purpose academic assistant. I am here to help both students and teachers with guidance, explanations, productivity, or any educational questions. How can I help you today?' }
];

// --- ADMIN MANAGEMENT FUNCTIONS ---

window.deleteSchoolUser = async function(userId, role) {
    if (!confirm(`Are you sure you want to remove this ${role}?`)) return;
    
    showLoader(true);
    try {
        await api.deleteSchoolUser(userId);
        await refreshDashboardData();
        utils.showToast(`${role} removed successfully`, 'success');
    } catch (err) {
        console.error('Error deleting user:', err);
        utils.showToast('Failed to remove user', 'error');
    } finally {
        showLoader(false);
    }
};

window.deleteItem = async function(type, itemId) {
    const typeName = type.charAt(0).toUpperCase() + type.slice(1);
    if (!confirm(`Are you sure you want to remove this ${typeName}?`)) return;
    
    showLoader(true);
    try {
        if (type === 'filiere') {
            await api.deleteFiliere(itemId);
        } else if (type === 'module') {
            await api.deleteModule(itemId);
        } else if (type === 'group') {
            await api.deleteGroup(itemId);
        } else if (type === 'assignment') {
            await api.deleteAssignment(itemId);
        }
        await refreshDashboardData();
        utils.showToast(`${typeName} removed successfully`, 'success');
    } catch (err) {
        console.error(`Error deleting ${type}:`, err);
        utils.showToast(`Failed to remove ${type}`, 'error');
    } finally {
        showLoader(false);
    }
};

window.closeSchoolModal = function() {
    document.getElementById('school-modal-overlay').classList.add('hidden');
};

// Open Subject Workspace (Feature 1)
window.openSubjectWorkspace = async function(moduleId, name, teacherName) {
    currentTutorModuleId = moduleId;
    currentTutorModuleName = name;
    currentTutorTeacherName = teacherName;

    // Set UI Details
    document.getElementById('workspace-title').textContent = `${name} | Subject Workspace`;
    document.getElementById('workspace-module-name').textContent = name;
    document.getElementById('workspace-teacher-name').textContent = teacherName || 'Not Assigned';
    
    // Find matching assignment in state or default profile description
    let descriptionText = 'No description available for this module.';
    if (state.studentProfile && state.studentProfile.assignments) {
        const assignment = state.studentProfile.assignments.find(a => a.moduleId._id === moduleId);
        if (assignment && assignment.moduleId.description) {
            descriptionText = assignment.moduleId.description;
        }
    }
    document.getElementById('workspace-module-desc').textContent = descriptionText;

    // Filter module resource support files from state.studentLessons
    const supportList = document.getElementById('workspace-resources-list-items');
    supportList.innerHTML = '';
    const relevantLessons = state.studentLessons.filter(l => l.moduleId._id === moduleId);

    if (relevantLessons.length === 0) {
        supportList.innerHTML = '<li class="empty-state" style="font-size: 0.85rem; padding: 0.75rem; border: none; background: none;">No official support files uploaded yet.</li>';
    } else {
        relevantLessons.forEach(l => {
            const hasFile = l.fileUrl;
            const fileButton = hasFile 
                ? `<a href="${l.fileUrl}" target="_blank" class="btn btn-outline btn-small" style="font-size:0.75rem; padding:0.25rem 0.5rem;">📎 Download File</a>`
                : `<span style="font-size:0.75rem; color:var(--text-muted);">Text Content Only</span>`;
            supportList.innerHTML += `
                <li style="display:flex; justify-content:space-between; align-items:center; padding: 0.75rem; background:var(--surface-hover); border-radius:var(--radius-md); border: 1px solid var(--border);">
                    <div style="flex:1; min-width:0; padding-right:10px;">
                        <strong style="font-size:0.85rem; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${l.title}</strong>
                        <small class="text-muted" style="font-size:0.75rem;">${l.content ? l.content.substring(0, 50) + '...' : ''}</small>
                    </div>
                    ${fileButton}
                </li>
            `;
        });
    }

    // Load Chat history
    if (!tutorChatHistory[moduleId]) {
        tutorChatHistory[moduleId] = [
            { role: 'ai', text: `Hello! I am your AI Subject Tutor for **${name}**. Ask me any questions about this module, concepts, or terms covered in your course material.` }
        ];
    }
    renderTutorChatMessages();

    switchSection('sec-subject-workspace');
};

function renderTutorChatMessages() {
    const chatBox = document.getElementById('tutor-chat-messages');
    if (!chatBox) return;
    chatBox.innerHTML = '';
    
    const messages = tutorChatHistory[currentTutorModuleId] || [];
    messages.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.className = `chat-message ${msg.role}`;
        
        // Basic Markdown-to-HTML formatting for lists, bold text, and code
        let formatted = msg.text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.06); padding:2px 4px; border-radius:4px;">$1</code>')
            .replace(/\n/g, '<br>');

        bubble.innerHTML = formatted;

        // Append Sources if any
        if (msg.sources && msg.sources.length > 0) {
            const srcDiv = document.createElement('div');
            srcDiv.className = 'chat-sources';
            srcDiv.innerHTML = `<strong>References:</strong> ` + msg.sources.map(s => `Chunk #${s.chunkNumber}`).join(', ');
            bubble.appendChild(srcDiv);
        }

        chatBox.appendChild(bubble);
    });
    chatBox.scrollTop = chatBox.scrollHeight;
}

window.sendTutorQuestion = async function(event) {
    if (event) event.preventDefault();
    const input = document.getElementById('tutor-chat-input');
    const question = input.value.trim();
    if (!question) return;

    // Reset input
    input.value = '';

    // Append to local history
    tutorChatHistory[currentTutorModuleId].push({ role: 'student', text: question });
    renderTutorChatMessages();

    // Loading indicator message
    tutorChatHistory[currentTutorModuleId].push({ role: 'ai', text: 'Thinking... Please wait.' });
    renderTutorChatMessages();

    try {
        const res = await api.askCourseTutor(currentTutorModuleId, question);
        
        // Remove 'Thinking...' message
        tutorChatHistory[currentTutorModuleId].pop();

        // Append real answer
        tutorChatHistory[currentTutorModuleId].push({
            role: 'ai',
            text: res.answer,
            sources: res.sources
        });
        renderTutorChatMessages();
    } catch (err) {
        console.error(err);
        tutorChatHistory[currentTutorModuleId].pop();
        tutorChatHistory[currentTutorModuleId].push({ role: 'ai', text: 'Sorry, I encountered an error answering your question. Please try again.' });
        renderTutorChatMessages();
    }
};

window.clearTutorChat = function() {
    tutorChatHistory[currentTutorModuleId] = [
        { role: 'ai', text: `Hello! I am your AI Subject Tutor for **${currentTutorModuleName}**. Ask me any questions about this module, concepts, or terms covered in your course material.` }
    ];
    renderTutorChatMessages();
};

// Open Homework Details Page (Feature 2)
window.openHomeworkDetails = async function(homeworkId) {
    currentHomeworkId = homeworkId;
    showLoader(true);
    
    try {
        const hw = state.studentHomework.find(h => h._id === homeworkId);
        if (!hw) throw new Error('Homework details not found');

        const deadline = new Date(hw.deadline);
        const isExpired = deadline < new Date();
        const dateStr = deadline.toLocaleString();

        // Set Details UI
        document.getElementById('hw-details-name').textContent = hw.title;
        document.getElementById('hw-details-module').textContent = hw.moduleId.name;
        document.getElementById('hw-details-teacher').textContent = hw.teacherId.name;
        document.getElementById('hw-details-deadline').textContent = dateStr;
        document.getElementById('hw-details-instructions').textContent = hw.instructions || 'No instructions provided.';

        // Attachments
        const attachmentsDiv = document.getElementById('hw-details-attachments-div');
        const attachmentsList = document.getElementById('hw-details-attachments-list');
        attachmentsList.innerHTML = '';
        if (hw.fileUrl) {
            attachmentsDiv.classList.remove('hidden');
            attachmentsList.innerHTML = `<a href="${hw.fileUrl}" target="_blank" class="btn btn-outline btn-small">📎 Reference Attachment File</a>`;
        } else {
            attachmentsDiv.classList.add('hidden');
        }

        // Final submit action binding
        const submitBtn = document.getElementById('btn-hw-final-submit');
        submitBtn.className = isExpired ? 'btn btn-outline btn-block' : 'btn btn-primary btn-block';
        submitBtn.disabled = isExpired;
        submitBtn.innerHTML = isExpired ? 'Deadline Passed' : '📤 Submit Homework';
        submitBtn.onclick = () => {
            openSubmitModal(hw._id, hw.title, dateStr);
        };

        // Reset AI Coach feedback display
        document.getElementById('hw-coach-feedback-section').classList.add('hidden');
        document.getElementById('form-hw-coach').reset();

        switchSection('sec-homework-details');
    } catch (err) {
        console.error(err);
        utils.showToast('Failed to load homework details.', 'error');
    } finally {
        showLoader(false);
    }
};

// Analyze Draft with AI Coach
window.analyzeHomeworkDraft = async function(event) {
    if (event) event.preventDefault();
    const fileInput = document.getElementById('hw-coach-file');
    const commentInput = document.getElementById('hw-coach-comment');
    
    if (!fileInput.files || fileInput.files.length === 0) {
        utils.showToast('Please select a draft file to analyze.', 'warning');
        return;
    }

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('homeworkId', currentHomeworkId);
    formData.append('submissionFile', file);
    formData.append('comment', commentInput.value || '');

    const analyzeBtn = document.getElementById('btn-hw-coach-analyze');
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = '🤖 Analyzing Draft...';
    showLoader(true);

    try {
        const feedback = await api.reviewHomeworkCoach(currentHomeworkId, formData);
        
        // Render lists
        const renderList = (id, list) => {
            const ul = document.getElementById(id);
            ul.innerHTML = '';
            if (!list || list.length === 0) {
                ul.innerHTML = '<li>None identified.</li>';
            } else {
                list.forEach(item => {
                    ul.innerHTML += `<li>${item}</li>`;
                });
            }
        };

        renderList('coach-strengths', feedback.strengths);
        renderList('coach-missing', feedback.missingConcepts);
        renderList('coach-clarification', feedback.clarificationNeeded);
        renderList('coach-recommendations', feedback.recommendations);

        // Show Feedback Section
        document.getElementById('hw-coach-feedback-section').classList.remove('hidden');
        utils.showToast('Educational feedback loaded!', 'success');
    } catch (err) {
        console.error(err);
        utils.showToast('Failed to analyze draft.', 'error');
    } finally {
        analyzeBtn.disabled = false;
        analyzeBtn.textContent = 'Analyze with AI Coach';
        showLoader(false);
    }
};

// General AI Assistant Chat (Feature 3)
function renderGeneralChatMessages() {
    const chatBox = document.getElementById('general-chat-messages');
    if (!chatBox) return;
    chatBox.innerHTML = '';

    generalChatHistory.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.className = `chat-message ${msg.role}`;
        
        let formatted = msg.text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.06); padding:2px 4px; border-radius:4px;">$1</code>')
            .replace(/\n/g, '<br>');

        bubble.innerHTML = formatted;
        chatBox.appendChild(bubble);
    });
    chatBox.scrollTop = chatBox.scrollHeight;
}

window.sendGeneralQuestion = async function(event) {
    if (event) event.preventDefault();
    const input = document.getElementById('general-chat-input');
    const question = input.value.trim();
    if (!question) return;

    input.value = '';

    generalChatHistory.push({ role: 'student', text: question });
    renderGeneralChatMessages();

    generalChatHistory.push({ role: 'ai', text: 'Thinking... Please wait.' });
    renderGeneralChatMessages();

    try {
        const res = await api.chatGeneralAssistant(question);
        
        generalChatHistory.pop();
        generalChatHistory.push({ role: 'ai', text: res.answer });
        renderGeneralChatMessages();
    } catch (err) {
        console.error(err);
        generalChatHistory.pop();
        generalChatHistory.push({ role: 'ai', text: 'Sorry, I encountered an error answering your question. Please try again.' });
        renderGeneralChatMessages();
    }
};

window.clearGeneralChat = function() {
    generalChatHistory = [
        { role: 'ai', text: 'Hello! I am your general-purpose academic assistant. I am here to help both students and teachers with guidance, explanations, productivity, or any educational questions. How can I help you today?' }
    ];
    renderGeneralChatMessages();
};

// ///////////////////////////////////////////////////////

window.openExamModal = function () {
    const modal = document.getElementById('exam-modal');
    const form  = document.getElementById('form-exam');
    if (!modal || !form) return;
    form.reset();
    modal.classList.remove('hidden');
};
 
window.closeExamModal = function () {
    const modal = document.getElementById('exam-modal');
    if (modal) modal.classList.add('hidden');
};
 
// Patch renderTeacherExams to write <tr> rows instead of <li> cards
// (replaces the existing renderTeacherExams function)
function renderTeacherExams() {
    const list = document.getElementById('list-teacher-exams');
    if (!list) return;
    list.innerHTML = '';
 
    if (!state.teacherExams || state.teacherExams.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="5" style="text-align:center; color:var(--text-muted); padding:2rem;">No exams scheduled yet.</td></tr>';
        return;
    }
 
    state.teacherExams.forEach(exam => {
        const date       = new Date(exam.examDate).toLocaleString();
        const groupName  = exam.groupId  ? exam.groupId.name  : 'Unknown Group';
        const moduleName = exam.moduleId ? exam.moduleId.name : 'Unknown Module';
        const desc       = exam.description
            ? (exam.description.length > 80 ? exam.description.substring(0, 80) + '…' : exam.description)
            : '—';
 
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${groupName}</td>
            <td>${moduleName}</td>
            <td><strong>${exam.title}</strong></td>
            <td style="font-weight:600; color:var(--primary);">${date}</td>
            <td style="color:var(--text-muted); font-size:0.85rem;">${desc}</td>
        `;
        list.appendChild(row);
    });
}

// ── 2. PUBLISH LESSON — modal helpers + table renderer ───────────────
 
window.openLessonModal = function () {
    const modal = document.getElementById('lesson-modal');
    const form  = document.getElementById('form-publish-lesson');
    if (!modal || !form) return;
    form.reset();
    window.toggleResourceType('link');
    modal.classList.remove('hidden');
};
 
window.closeLessonModal = function () {
    const modal = document.getElementById('lesson-modal');
    if (modal) modal.classList.add('hidden');
};
 
window.closeLessonDetailsModal = function () {
    const modal = document.getElementById('lesson-details-modal');
    if (modal) modal.classList.add('hidden');
};
 
window.openLessonDetails = function (lessonId) {
    const lesson = state.teacherHistory.find(l => l._id === lessonId);
    if (!lesson) return;
 
    document.getElementById('ld-title').textContent       = lesson.title || '—';
    document.getElementById('ld-group-badge').textContent = lesson.groupId  ? lesson.groupId.name  : 'Unknown Group';
    document.getElementById('ld-module').textContent      = lesson.moduleId ? lesson.moduleId.name : 'Unknown Module';
    document.getElementById('ld-instructions').textContent = lesson.content || 'No instructions provided.';
 
    const resourceDiv = document.getElementById('ld-resource');
    if (lesson.fileUrl) {
        resourceDiv.innerHTML = `<a href="${lesson.fileUrl}" target="_blank" class="btn btn-outline btn-small">📎 Open Resource</a>`;
    } else {
        resourceDiv.innerHTML = '<span class="text-muted" style="font-size:0.9rem;">No resource attached.</span>';
    }
 
    const created = lesson.createdAt
        ? new Date(lesson.createdAt).toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' })
        : '—';
    document.getElementById('ld-created-at').textContent = created;
 
    document.getElementById('lesson-details-modal').classList.remove('hidden');
};
 
// Patch renderTeacherHistory to write <tr> rows + eye icon
// (replaces the existing renderTeacherHistory function)
function renderTeacherHistory() {
    const list = document.getElementById('list-teacher-history');
    if (!list) return;
    list.innerHTML = '';
 
    if (!state.teacherHistory || state.teacherHistory.length === 0) {
        list.innerHTML = '<tr class="empty-row"><td colspan="5" style="text-align:center; color:var(--text-muted); padding:2rem;">No lessons published yet.</td></tr>';
        return;
    }
 
    const sorted = [...state.teacherHistory].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
 
    sorted.forEach((l, index) => {
        const groupName  = l.groupId  ? l.groupId.name  : '—';
        const moduleName = l.moduleId ? l.moduleId.name : '—';
        const status     = l.status   ? l.status.toLowerCase() : 'published';
        const statusHtml = status === 'draft'
            ? '<span class="badge badge-pending">Draft</span>'
            : '<span class="badge badge-completed">Published</span>';
 
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${groupName}</td>
            <td>${moduleName}</td>
            <td><strong>${l.title}</strong></td>
            <td>${statusHtml}</td>
            <td style="text-align:center;">
                <button class="btn btn-outline btn-small" title="View Details"
                        onclick="openLessonDetails('${l._id}')">👁</button>
            </td>
        `;
        list.appendChild(row);
    });
}
 
// ── 3. IA PLANNER — history table + session detail routing ───────────
 
// Call this when the teacher navigates to the History page
window.renderPlannerHistoryTable = async function () {
    const tbody = document.getElementById('planner-history-table');
    if (!tbody) return;
 
    let sessions = [];
    try {
        sessions = await api.getPlanningSessions();
    } catch (e) {
        console.error('Failed to load planning sessions', e);
    }
 
    tbody.innerHTML = '';
 
    if (!sessions || sessions.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="6" style="text-align:center; color:var(--text-muted); padding:2rem;">No planning sessions found.</td></tr>';
        return;
    }
 
    // Sort newest first
    const sorted = [...sessions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
 
    sorted.forEach(session => {
        const totalSeances = session.generatedPlan?.sessions?.length || 0;
        const validated    = session.validatedSessions?.length || 0;
        const createdAt    = new Date(session.createdAt).toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' });
        const totalHours   = session.totalHours || '—';
 
        let modName = 'Unknown Module';
        if (session.moduleId) {
            if (typeof session.moduleId === 'object' && session.moduleId.name) {
                modName = session.moduleId.name;
            } else {
                const found = state.modules?.find(m => m._id === session.moduleId);
                if (found) modName = found.name;
            }
        }
 
        const fileHtml = session.syllabusFileName
            ? `<span style="font-size:0.82rem;">📄 ${session.syllabusFileName}</span>`
            : '<span class="text-muted" style="font-size:0.82rem;">—</span>';
 
        const validatedBadge = validated === totalSeances && totalSeances > 0
            ? `<span class="badge badge-completed">${validated}/${totalSeances}</span>`
            : `<span class="badge badge-pending">${validated}/${totalSeances}</span>`;
 
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${modName}</strong></td>
            <td>${totalHours}h</td>
            <td>${validatedBadge}</td>
            <td>${createdAt}</td>
            <td>${fileHtml}</td>
            <td>
                <button class="btn btn-outline btn-small"
                        onclick="openPlannerSessionDetail('${session._id}')">
                    View →
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
};
 
// Open a specific session's detail page
window.openPlannerSessionDetail = async function (sessionId) {
    showLoader(true);
    try {
        const session = await api.request(`/ai-planner/sessions/${sessionId}`);
        activePlannerSessionId = sessionId;
        activeSessionData = session;
        activeSeance = null;
 
        // Resolve module name
        let modName = 'Session Plan';
        if (session.moduleId) {
            if (typeof session.moduleId === 'object' && session.moduleId.name) {
                modName = session.moduleId.name;
            } else {
                const found = state.modules?.find(m => m._id === session.moduleId);
                if (found) modName = found.name;
            }
        }
 
        // Set header
        document.getElementById('detail-module-title').textContent = modName;
        document.getElementById('detail-module-meta').textContent  =
            `Total: ${session.totalHours}h  ·  Generated: ${new Date(session.createdAt).toLocaleDateString()}`;
        document.getElementById('planner-active-module-title').textContent = `${modName} — ${session.totalHours}h`;
 
        // Progress
        const sessions  = session.generatedPlan?.sessions || [];
        const validated = session.validatedSessions || [];
        const pct       = sessions.length ? Math.round((validated.length / sessions.length) * 100) : 0;
        document.getElementById('detail-progress-stats').textContent = `${validated.length} / ${sessions.length} sessions`;
        const bar = document.getElementById('detail-progress-bar');
        bar.style.width      = `${pct}%`;
        bar.style.background = pct === 100 ? 'var(--success)' : 'var(--warning)';
 
        // Reset workspace
        document.getElementById('planner-workspace-empty').classList.remove('hidden');
        document.getElementById('planner-workspace-lazy-generate').classList.add('hidden');
        document.getElementById('planner-workspace-content').classList.add('hidden');
 
        // Build session list
        const list = document.getElementById('session-list');
        list.innerHTML = '';
        if (sessions.length === 0) {
            list.innerHTML = '<li style="padding:2rem; text-align:center; color:var(--text-muted);">No sessions in this plan.</li>';
        } else {
            sessions.forEach(s => {
                const isValidated = validated.includes(s.seanceNumber);
                const hasDetails  = s.hasContent !== false;
 
                const li = document.createElement('li');
                li.style.cssText = 'cursor:pointer; padding:12px 14px; border-bottom:1px solid var(--border); transition:background 0.15s;';
                if (isValidated) li.style.borderLeft = '4px solid var(--success)';
                li.onmouseenter = () => li.style.background = 'var(--surface-hover)';
                li.onmouseleave = () => li.style.background = '';
                li.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="min-width:0;">
                            <div style="display:flex; align-items:center; gap:6px; margin-bottom:3px;">
                                <span class="planner-badge" style="font-size:0.68rem; padding:0.1rem 0.4rem; margin:0; display:inline-block; box-shadow:none;">Session ${s.seanceNumber}</span>
                                ${!hasDetails ? '<span style="font-size:0.68rem; color:var(--text-muted); border:1px solid var(--border); border-radius:4px; padding:0 5px;">Skeleton</span>' : ''}
                            </div>
                            <strong style="font-size:0.88rem; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${s.title}</strong>
                            <span class="text-muted" style="font-size:0.78rem;">${s.duration}h</span>
                        </div>
                        ${isValidated ? '<span style="color:var(--success); font-size:1rem;">✅</span>' : ''}
                    </div>
                `;
                li.onclick = () => openSessionDetail(s);
                list.appendChild(li);
            });
        }
 
        switchSection('sec-planner-session-detail');
    } catch (e) {
        console.error('Failed to load session detail:', e);
        utils.showToast('Failed to load session plan.', 'error');
    } finally {
        showLoader(false);
    }
};
 
// ── Hook switchSection to load history table ─────────────────────────
// Patch into the existing switchSection function.
// Find the block that checks `if (sectionId === 'sec-ai-planner')` and add below it:
//
//   if (sectionId === 'sec-planner-history') {
//       window.renderPlannerHistoryTable();
//   }
//
// Or add to the existing switchSection body:
 
const _origSwitchSection = window.switchSection;
window.switchSection = function (sectionId) {
    _origSwitchSection(sectionId);
 
    // Extra hook: load planner history table
    if (sectionId === 'sec-planner-history') {
        window.renderPlannerHistoryTable();
    }
};
 
// ── 4. SIDEBAR — add new planner-related sections to teacher menu ─────
// In initSidebar(), the teacherMenu array controls which nav items appear.
// ADD the following two entries to teacherMenu (after 'sec-ai-planner'):
//
//   { id: 'sec-planner-history',        label: 'Planner History' },
//   { id: 'sec-planner-session-detail', label: 'Session Detail'  },   // optional, hidden entry
//
// These pages are navigated to programmatically; only History needs a nav item.
// The simplest patch — override initSidebar's teacherMenu after the fact:
 
const _origInitSidebar = window.initSidebar || function(){};
// (initSidebar is called inside DOMContentLoaded so we don't need to re-patch it,
//  just edit the teacherMenu array directly in your existing initSidebar function
//  and add the two entries shown above.)
 
// ════════════════════════════════════════════════════════════════════════
//  END OF ADDITIONS
// ════════════════════════════════════════════════════════════════════════