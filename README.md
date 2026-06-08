# 🎓 Tadris+ — School Management Platform

A full-stack REST API for managing schools, teachers, and students with role-based access control (RBAC), AI-powered lesson planning, and collaborative learning channels.

---

## 🛠️ Tech Stack

| Layer        | Technology                              |
|--------------|-----------------------------------------|
| Runtime      | Node.js + Express.js v5                 |
| Database     | MongoDB (via Mongoose)                  |
| Auth         | JWT (JSON Web Tokens) + bcrypt          |
| File Uploads | Multer                                  |
| AI Feature   | Google Gemini REST API                  |
| Dev Tool     | Nodemon                                 |

---

## 🔐 Roles Overview

The system has **3 distinct roles**, each with its own set of permissions and accessible features:

| Role      | Description                                                  |
|-----------|--------------------------------------------------------------|
| `school`  | The school administrator. Manages all users and academics.   |
| `teacher` | Educators assigned to groups. Manages lessons and homework.  |
| `student` | Learners enrolled in groups. Accesses content and submits.   |

All protected routes require a valid **Bearer JWT token** in the `Authorization` header.

---

## 🏫 Role: `school` (School Administrator)

> **Middleware:** `protect` + `schoolOnly`  
> **Base route:** `/api/school`

### ✅ Features & Authorizations

#### 📊 Dashboard & Analytics
| Feature                  | Method | Endpoint             | Authorization |
|--------------------------|--------|----------------------|---------------|
| View dashboard analytics | GET    | `/dashboard`         | `school` only |
| View all channels        | GET    | `/channels`          | `school` only |

#### 👥 User Management
| Feature             | Method | Endpoint             | Authorization |
|---------------------|--------|----------------------|---------------|
| List all teachers   | GET    | `/users/teachers`    | `school` only |
| Add a new teacher   | POST   | `/users/teachers`    | `school` only |
| List all students   | GET    | `/users/students`    | `school` only |
| Add a new student   | POST   | `/users/students`    | `school` only |
| Edit any user       | PUT    | `/users/:id`         | `school` only |
| Delete any user     | DELETE | `/users/:id`         | `school` only |

#### 🏛️ Academic Hierarchy Management
| Feature               | Method | Endpoint             | Authorization |
|-----------------------|--------|----------------------|---------------|
| List all filieres     | GET    | `/filieres`          | `school` only |
| Create a filiere      | POST   | `/filieres`          | `school` only |
| Delete a filiere      | DELETE | `/filieres/:id`      | `school` only |
| List all groups       | GET    | `/groups`            | `school` only |
| Create a group        | POST   | `/groups`            | `school` only |
| Delete a group        | DELETE | `/groups/:id`        | `school` only |
| List all modules      | GET    | `/modules`           | `school` only |
| Create a module       | POST   | `/modules`           | `school` only |
| Delete a module       | DELETE | `/modules/:id`       | `school` only |
| List assignments      | GET    | `/assignments`       | `school` only |
| Create an assignment  | POST   | `/assignments`       | `school` only |

---

## 👨‍🏫 Role: `teacher` (Educator)

> **Middleware:** `protect` + `teacherOnly`  
> **Base routes:** `/api/teacher`, `/api/ai-planner`, `/api/channels`, `/api/resources`

### ✅ Features & Authorizations

#### 📚 Group & Lesson Management
| Feature                          | Method | Endpoint                               | Authorization   |
|----------------------------------|--------|----------------------------------------|-----------------|
| View assigned groups             | GET    | `/api/teacher/groups`                  | `teacher` only  |
| View students in a group         | GET    | `/api/teacher/groups/:groupId/students`| `teacher` only  |
| View lessons for a group         | GET    | `/api/teacher/groups/:groupId/lessons` | `teacher` only  |
| Create a lesson (file upload)    | POST   | `/api/teacher/lessons`                 | `teacher` only  |
| View lesson history              | GET    | `/api/teacher/history`                 | `teacher` only  |

#### 📝 Homework Management
| Feature                          | Method | Endpoint                                       | Authorization  |
|----------------------------------|--------|------------------------------------------------|----------------|
| Create homework (file upload)    | POST   | `/api/teacher/homework`                        | `teacher` only |
| View homework history            | GET    | `/api/teacher/homework/history`                | `teacher` only |
| View student submissions         | GET    | `/api/teacher/homework/:homeworkId/submissions`| `teacher` only |

#### 📋 Exam Management
| Feature               | Method | Endpoint                       | Authorization  |
|-----------------------|--------|--------------------------------|----------------|
| Create an exam        | POST   | `/api/teacher/exams`           | `teacher` only |
| View exam history     | GET    | `/api/teacher/exams/history`   | `teacher` only |

#### 🤖 AI-Powered Lesson Planner
| Feature                        | Method | Endpoint                              | Authorization  |
|--------------------------------|--------|---------------------------------------|----------------|
| Create a planning session      | POST   | `/api/ai-planner/create`              | `teacher` only |
| Generate seance plan (AI)      | POST   | `/api/ai-planner/generate`            | `teacher` only |
| List all planning sessions     | GET    | `/api/ai-planner/sessions`            | `teacher` only |
| View a specific session        | GET    | `/api/ai-planner/sessions/:sessionId` | `teacher` only |
| Regenerate a specific seance   | PUT    | `/api/ai-planner/regenerate/:seanceId`| `teacher` only |
| Validate & finalize planning   | PUT    | `/api/ai-planner/validate/:sessionId` | `teacher` only |

#### 📢 Channels (Collaboration)
| Feature                  | Method | Endpoint                    | Authorization  |
|--------------------------|--------|-----------------------------|----------------|
| Create a channel         | POST   | `/api/channels`             | `teacher` only |
| Add content to a channel | POST   | `/api/channels/:id/content` | `teacher` only |
| View all channels        | GET    | `/api/channels`             | Any logged-in  |
| View channel details     | GET    | `/api/channels/:id`         | Any logged-in  |
| View channel content     | GET    | `/api/channels/:id/content` | Any logged-in  |

#### 📁 Resources
| Feature           | Method | Endpoint          | Authorization  |
|-------------------|--------|-------------------|----------------|
| Upload a resource | POST   | `/api/resources`  | `teacher` only |
| View resources    | GET    | `/api/resources`  | Any logged-in  |

---

## 🎓 Role: `student` (Learner)

> **Middleware:** `protect` (student access enforced by group membership checks)  
> **Base route:** `/api/student`

### ✅ Features & Authorizations

#### 📖 Academic Content Access
| Feature                             | Method | Endpoint                                  | Authorization |
|-------------------------------------|--------|-------------------------------------------|---------------|
| View lessons (own group only)       | GET    | `/api/student/lessons`                    | Logged-in     |
| View homework (own group only)      | GET    | `/api/student/homework`                   | Logged-in     |
| View exams (own group only)         | GET    | `/api/student/exams`                      | Logged-in     |
| View personal profile & assignments | GET    | `/api/student/profile`                    | Logged-in     |

#### 📤 Homework Submission
| Feature                              | Method | Endpoint                                  | Authorization                                  |
|--------------------------------------|--------|-------------------------------------------|------------------------------------------------|
| Submit homework (file/link)          | POST   | `/api/student/homework/:id/submit`        | Logged-in + must be in group + before deadline |
| View own submission for a homework   | GET    | `/api/student/homework/:id/my-submission` | Logged-in                                      |

#### 📢 Channels (Collaboration)
| Feature              | Method | Endpoint            | Authorization |
|----------------------|--------|---------------------|---------------|
| Browse all channels  | GET    | `/api/channels`     | Logged-in     |
| Join a channel       | POST   | `/api/channels/join`| Logged-in     |
| View channel details | GET    | `/api/channels/:id` | Logged-in     |
| Read channel content | GET    | `/api/channels/:id/content` | Logged-in |

---

## 🔁 Shared Features (All Roles)

> **Middleware:** `protect` — available to any authenticated user

| Feature                   | Method | Endpoint                  | Authorization |
|---------------------------|--------|---------------------------|---------------|
| View personal tasks       | GET    | `/api/tasks`              | Any logged-in |
| Create a task             | POST   | `/api/tasks`              | Any logged-in |
| Update a task             | PATCH  | `/api/tasks/:id`          | Any logged-in |
| View recommendations      | GET    | `/api/recommendations`    | Any logged-in |
| Browse resources          | GET    | `/api/resources`          | Any logged-in |
| Browse channels           | GET    | `/api/channels`           | Any logged-in |

---

## 🔓 Public Routes (No Auth Required)

| Feature   | Method | Endpoint           | Authorization |
|-----------|--------|--------------------|---------------|
| Register  | POST   | `/api/auth/register` | Public      |
| Login     | POST   | `/api/auth/login`    | Public      |

---

## 📁 Project Structure

```
School-managing/
├── app.js                  # Express entry point & route mounting
├── config/                 # DB connection config
├── controllers/            # Business logic per feature
│   ├── authController.js
│   ├── schoolController.js
│   ├── teacherController.js
│   ├── aiPlannerController.js
│   ├── channelController.js
│   ├── resourceController.js
│   ├── taskController.js
│   ├── recommendationController.js
│   └── ...
├── middlewares/
│   └── authMiddleware.js   # protect, teacherOnly, schoolOnly
├── models/                 # Mongoose schemas
│   ├── User.js
│   ├── Lesson.js
│   ├── Homework.js
│   ├── HomeworkSubmission.js
│   ├── Exam.js
│   ├── Channel.js
│   ├── ChannelContent.js
│   ├── ChannelMember.js
│   ├── Resource.js
│   ├── Task.js
│   ├── AIPlanningSession.js
│   ├── SeancePlan.js
│   ├── Assignment.js
│   ├── Filiere.js
│   ├── Group.js
│   ├── Module.js
│   ├── School.js
│   └── Subject.js
├── routes/                 # Express route definitions
│   ├── authRoutes.js
│   ├── schoolRoutes.js
│   ├── teacherRoutes.js
│   ├── studentRoutes.js
│   ├── aiPlannerRoutes.js
│   ├── channelRoutes.js
│   ├── resourceRoutes.js
│   ├── taskRoutes.js
│   ├── recommendationRoutes.js
│   └── ...
├── services/
│   └── generatePlanning.js # Google Gemini AI integration
├── uploads/                # Uploaded files (lessons, homework)
├── .env                    # Environment variables (never commit!)
├── .env.example            # Template for environment variables
└── package.json
```

---

## ⚙️ Setup & Running

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your values:
```env
MONGO_URI=mongodb://localhost:27017/tadris-plus
JWT_SECRET=your_jwt_secret_here
GEMINI_API_KEY=AIza...your-gemini-key...
PORT=5000
```

### 3. Start the server

**Development (with auto-reload):**
```bash
npm run dev
```

**Production:**
```bash
npm start
```

---

## 🔑 Authentication Flow

1. **Register** a user via `POST /api/auth/register` with `{ name, email, password, role }`
2. **Login** via `POST /api/auth/login` → receive a JWT token
3. **Attach the token** to all protected requests:
   ```
   Authorization: Bearer <your_token>
   ```

> ⚠️ **Security Note:** Never commit your `.env` file to source control. Use `.env.example` as a safe template.

---

## 🤖 AI Planning Feature

Teachers can generate AI-powered lesson plans (seance plans) using the **Google Gemini** API:

- Create a session for a specific module and group
- Gemini generates structured seance plans with objectives, duration, and activities
- Teachers can regenerate individual seances or validate the full plan
- Sessions are persisted in MongoDB for future reference

> Requires `GEMINI_API_KEY` in your `.env` file.
