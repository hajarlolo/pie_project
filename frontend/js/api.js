// API Config and Methods

const API_BASE_URL = '/api';

const api = {
    // Helper for requests
    request: async (endpoint, method = 'GET', body = null) => {
        const headers = {};
        if (!(body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
        }

        const token = utils.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            method,
            headers
        };

        if (body) {
            config.body = (body instanceof FormData) ? body : JSON.stringify(body);
        }

        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || data.message || 'API Error');
            }
            
            return data;
        } catch (error) {
            utils.showToast(error.message, 'error', 'Error');
            throw error;
        }
    },

    // Auth
    login: (credentials) => api.request('/auth/login', 'POST', credentials),
    register: (userData) => api.request('/auth/register', 'POST', userData),

    // Subjects
    getSubjects: () => api.request('/subjects'),
    createSubject: (data) => api.request('/subjects', 'POST', data),

    // Tasks
    getTasks: () => api.request('/tasks'),
    createTask: (data) => api.request('/tasks', 'POST', data),
    completeTask: (id) => api.request(`/tasks/${id}`, 'PATCH'),

    // Exams
    getExams: () => api.request('/exams'),
    createPersonalExam: (data) => api.request('/exams', 'POST', data),

    // Resources
    getResources: () => api.request('/resources'),
    createResource: (data) => api.request('/resources', 'POST', data),

    // Recommendations
    getRecommendations: () => api.request('/recommendations'),

    // Users (Teacher specific)
    getStudents: () => api.request('/users/students'),



    // School Administration
    getSchoolDashboard: () => api.request('/school/dashboard'),
    getSchoolTeachers: () => api.request('/school/users/teachers'),
    getSchoolStudents: () => api.request('/school/users/students'),
    addSchoolUser: (role, data) => api.request(`/school/users/${role}s`, 'POST', data),
    editSchoolUser: (id, data) => api.request(`/school/users/${id}`, 'PUT', data),
    deleteSchoolUser: (id) => api.request(`/school/users/${id}`, 'DELETE'),

    // School Hierarchy
    getFilieres: () => api.request('/school/filieres'),
    createFiliere: (data) => api.request('/school/filieres', 'POST', data),
    deleteFiliere: (id) => api.request(`/school/filieres/${id}`, 'DELETE'),

    getGroups: () => api.request('/school/groups'),
    createGroup: (data) => api.request('/school/groups', 'POST', data),
    deleteGroup: (id) => api.request(`/school/groups/${id}`, 'DELETE'),

    getModules: () => api.request('/school/modules'),
    createModule: (data) => api.request('/school/modules', 'POST', data),
    deleteModule: (id) => api.request(`/school/modules/${id}`, 'DELETE'),

    getAssignments: () => api.request('/school/assignments'),
    createAssignment: (data) => api.request('/school/assignments', 'POST', data),
    deleteAssignment: (id) => api.request(`/school/assignments/${id}`, 'DELETE'),

    // Teacher Specific
    getTeacherGroups: () => api.request('/teacher/groups'),
    getGroupStudents: (groupId) => api.request(`/teacher/groups/${groupId}/students`),
    getGroupLessons: (groupId) => api.request(`/teacher/groups/${groupId}/lessons`),
    getTeacherHistory: () => api.request('/teacher/history'),
    getTeacherHomeworkHistory: () => api.request('/teacher/homework/history'),
    getTeacherExamHistory: () => api.request('/teacher/exams/history'),
    createLesson: (data) => api.request('/teacher/lessons', 'POST', data),
    createHomework: (data) => api.request('/teacher/homework', 'POST', data),
    createTeacherExam: (data) => api.request('/teacher/exams', 'POST', data),

    // Student Specific
    getStudentLessons: () => api.request('/student/lessons'),
    getStudentHomework: () => api.request('/student/homework'),
    getStudentExams: () => api.request('/student/exams'),
    getStudentProfile: () => api.request('/student/profile'),
    getProfile: () => api.request('/users/profile'),
    updateProfile: (data) => api.request('/users/profile', 'PUT', data),
    uploadAvatar: (formData) => api.request('/users/upload-avatar', 'POST', formData),
    submitHomework: (homeworkId, formData) => api.request(`/student/homework/${homeworkId}/submit`, 'POST', formData),
    getMySubmission: (homeworkId) => api.request(`/student/homework/${homeworkId}/my-submission`),
    
    // Student AI Features
    askCourseTutor: (moduleId, question) => api.request('/course-tutor/ask', 'POST', { moduleId, question }),
    reviewHomeworkCoach: (homeworkId, formData) => api.request('/homework-coach/review', 'POST', formData),
    chatGeneralAssistant: (question) => api.request('/general-assistant/chat', 'POST', { question }),

    // Teacher - Submissions
    getHomeworkSubmissions: (homeworkId) => api.request(`/teacher/homework/${homeworkId}/submissions`),

    // AI Planner
    getPlanningSessions: () => api.request('/ai-planner/sessions'),
    createPlanningSession: (data) => api.request('/ai-planner/generate', 'POST', data),
    validatePlanningSession: (sessionId) => api.request(`/ai-planner/validate/${sessionId}`, 'PUT'),
    validateSeance: (sessionId, seanceNumber) => api.request(`/ai-planner/sessions/${sessionId}/validate/${seanceNumber}`, 'PUT'),
    updateSeance: (sessionId, seanceNumber, data) => api.request(`/ai-planner/sessions/${sessionId}/update/${seanceNumber}`, 'PUT', data),
    redoSeance: (sessionId, seanceNumber, comment) => api.request(`/ai-planner/sessions/${sessionId}/redo/${seanceNumber}`, 'POST', { comment }),
    
    // Ingestion pipeline routes
    startIngestion: (data) => api.request('/ai-planner/ingest', 'POST', data),
    getIngestionStatus: (moduleId) => api.request(`/ai-planner/ingest-status/${moduleId}`),
    saveCurriculum: (moduleId, topics) => api.request(`/ai-planner/curriculum/${moduleId}`, 'PUT', { topics }),
    generateSkeleton: (data) => api.request('/ai-planner/generate-skeleton', 'POST', data),
    generateSessionContent: (sessionId, seanceNumber) => api.request(`/ai-planner/sessions/${sessionId}/content/${seanceNumber}`, 'POST')
};
