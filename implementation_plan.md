# Implementation Plan - Enhanced AI Planning Workflow

Redesign and enhance the AI Planning workflow for teachers to support dual allowed durations, detailed session views, inline editing, individual session validation, AI-powered redo with feedback, pedagogical coherence checks, and progress tracking.

## Proposed Changes

We will modify the backend services, models, controllers, and frontend templates and logic to enable the enhanced workflow.

---

### 🗄️ Database & Services

#### [MODIFY] [AIPlanningSession.js](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/models/AIPlanningSession.js)
- Extend the schema to store:
  - `allowedDurations`: Array of numbers (e.g., `[5, 2.5]`).
  - `validatedSessions`: Array of seance numbers that have been validated by the teacher.

#### [MODIFY] [generatePlanning.js](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/services/generatePlanning.js)
- Update `generatePlanning` to accept `allowedDurations` (e.g., `[5, 2.5]`).
- Revise the prompt to:
  1. Enforce that session durations must ONLY be chosen from the `allowedDurations` list.
  2. Enforce that the sum of all session durations must exactly equal `totalHours`.
  3. Include a `concepts` array of strings for each session.
  4. Enforce strict pedagogical coherence checks (theory before practice, logical sequencing, no duplicates).
  5. Include a specific check: "Deep Learning must be scheduled after Data Preprocessing".
  6. Return a structured JSON containing the coherent, ordered list of sessions.

---

### 🕹️ Controllers & API Endpoints

#### [MODIFY] [aiPlannerController.js](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/controllers/aiPlannerController.js)
- **`createPlanning`**: Accept `allowedDurations` in the request body and save to the session.
- **`generatePlanning`**: Accept `allowedDurations` and pass it to the updated `generatePlanning` service.
- **`validateSeance` [NEW]**: Create an endpoint `/api/ai-planner/sessions/:sessionId/validate/:seanceNumber` to validate a specific seance.
- **`redoSeance` [NEW]**: Create an endpoint `/api/ai-planner/sessions/:sessionId/redo/:seanceNumber` to regenerate a specific seance.
  - Takes `{ comment }` in the body.
  - Fetches the current planning session.
  - Formulates a focused prompt to Gemini: "Regenerate only Session X out of the plan. Feedback: [comment]. Original session details: [original]."
  - Replaces the session in `generatedPlan.sessions` and saves it.
- **`updateSeance` [NEW]**: Create an endpoint `/api/ai-planner/sessions/:sessionId/update/:seanceNumber` to save manual edits (objectives, concepts, activities, resources) made by the teacher.

---

### 🛣️ Routes

#### [MODIFY] [aiPlannerRoutes.js](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/routes/aiPlannerRoutes.js)
- Register the new endpoints:
  - `PUT /sessions/:sessionId/validate/:seanceNumber` -> `validateSeance`
  - `POST /sessions/:sessionId/redo/:seanceNumber` -> `redoSeance`
  - `PUT /sessions/:sessionId/update/:seanceNumber` -> `updateSeance`

---

### 🎨 Frontend & Stylesheets

#### [MODIFY] [dashboard.html](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/frontend/dashboard.html)
- Redesign `#sec-ai-planner` to reflect the multi-step enhanced planner interface:
  - **Create Form**: Add two dropdowns/inputs for selecting two allowed durations (e.g. primary and secondary, with standard options like `5h`, `4h`, `3h`, `2h30`, `2h`, `1.5h`, `1h`).
  - **Main Session Detail View**: Expand the layout to show the session details on the right and progress tracker/sessions list on the left.
  - Add editable inputs/textareas for Objectives, Concepts, Activities, and Resources that toggle with an `✏ Edit` / `💾 Save` workflow.
  - Add `[ Validate ]` and `[ Redo ]` action buttons to each session list item or detailed view.
  - Add a feedback input dialog for `[ Redo ]`.
  - Add an **Export to PDF** button.

#### [MODIFY] [dashboard.js](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/frontend/js/dashboard.js)
- Rewrite `window.fetchPlanningSessions` and helper functions to manage the new interactive UI state:
  - Load available modules and populate options dynamically.
  - Calculate progress tracking stats (validated vs pending) and update the progress bar.
  - Implement the `✏ Edit` inline transition and `💾 Save` logic using `/api/ai-planner/sessions/:sessionId/update/:seanceNumber`.
  - Implement `[ Validate ]` calling `/api/ai-planner/sessions/:sessionId/validate/:seanceNumber`.
  - Implement `[ Redo ]` with feedback overlay/prompt calling `/api/ai-planner/sessions/:sessionId/redo/:seanceNumber`.
  - Implement basic PDF printing trigger/export wrapper.

#### [MODIFY] [api.js](file:///c:/Users/HP/OneDrive/Documents/studies/2%20%C3%A8me%20ann%C3%A9e/PIE/School-managing/frontend/js/api.js)
- Expose the three new API routes:
  - `validateSeance(sessionId, seanceNumber)`
  - `redoSeance(sessionId, seanceNumber, comment)`
  - `updateSeance(sessionId, seanceNumber, seanceData)`

---

## Verification Plan

### Automated/Manual Testing Steps
1. Log in as a teacher.
2. Navigate to "AI Planner".
3. Verify that the session creation form asks for:
   - Module Selection
   - Total hours
   - **Allowed Durations** (choose two options, e.g. 5h and 2h30).
4. Create the session and wait for AI generation.
5. Verify the generated list of sessions:
   - Ensure the total duration equals the module's total hours.
   - Ensure only the two allowed durations are used.
   - Ensure the topics are in a logical pedagogical order.
6. Click on a session (e.g. Session 3) to view the details (Objectives, Concepts, Activities, Resources).
7. Click `✏ Edit` on any of these sections, edit the text, and click `💾 Save`. Refresh the page or click around to verify the edit persisted in the database.
8. Click `[ Validate ]` on a session and check that the session's card shows a validated checkmark, and the progress tracking stats update.
9. Click `[ Redo ]` on another session, enter a comment (e.g. "Add more practical exercises"), and check that Gemini successfully regenerated only that session details and that it was saved.
10. Click the **Export to PDF** button and verify a clean printed view of the plan is generated.
