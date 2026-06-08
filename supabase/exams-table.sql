-- Run once in Supabase → SQL Editor if POST /api/teacher/exams returns 500
-- (table missing: "Could not find the table public.exams")

create table if not exists exams (
  id UUID primary key default gen_random_uuid(),
  title VARCHAR(255) not null,
  description TEXT,
  exam_date TIMESTAMP not null,
  user_id UUID references users (id),
  subject_id UUID references subjects (id),
  teacher_id UUID references users (id),
  group_id UUID references groups (id),
  module_id UUID references modules (id),
  school_id UUID references schools (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create index if not exists idx_exams_teacher_id on exams (teacher_id);
create index if not exists idx_exams_user_id on exams (user_id);
create index if not exists idx_exams_group_id on exams (group_id);
create index if not exists idx_exams_exam_date on exams (exam_date);
