create type user_role as ENUM('student', 'teacher', 'school');

create type task_status as ENUM('pending', 'completed');

create type planning_status as ENUM('pending', 'completed', 'failed', 'validated');

create type log_level as ENUM('info', 'warning', 'error');

create type activity_type as ENUM(
  'lecture',
  'exercise',
  'discussion',
  'assessment',
  'project',
  'other'
);

create type ingestion_status as ENUM(
  'idle',
  'extracting',
  'chunking',
  'analyzing',
  'consolidating',
  'completed',
  'failed'
);
CREATE TABLE schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(255) NOT NULL,
    address TEXT,
    email VARCHAR(255),
    phone VARCHAR(50),

    logo_url TEXT,
    website TEXT,

    city VARCHAR(100),
    country VARCHAR(100),

    description TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
create table filieres (
  id UUID primary key default gen_random_uuid (),
  school_id UUID not null references schools (id) on delete CASCADE,
  name VARCHAR(255) not null,
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table groups (
  id UUID primary key default gen_random_uuid (),
  name VARCHAR(255) not null,
  filiere_id UUID not null references filieres (id),
  school_id UUID not null references schools (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table users (
  id UUID primary key default gen_random_uuid (),
  name VARCHAR(255) not null,
  email VARCHAR(255) unique not null,
  password TEXT unique not null,
  role user_role not null,
  school_id UUID references schools (id),
  group_id UUID references groups (id),
  photo_url TEXT,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  gender VARCHAR(30),
  birth_date DATE,
  phone VARCHAR(50),
  address TEXT,
  bio TEXT,
  student_code VARCHAR(100),
  parent_name VARCHAR(255),
  parent_phone VARCHAR(50),
  emergency_contact VARCHAR(255),
  teacher_code VARCHAR(100),
  specialization VARCHAR(255),
  qualification VARCHAR(255),
  experience_years INTEGER default 0,
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table modules (
  id UUID primary key default gen_random_uuid (),
  name VARCHAR(255) not null,
  school_id UUID not null references schools (id),
  filiere_id UUID not null references filieres (id),
  description TEXT default '',
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table assignments (
  id UUID primary key default gen_random_uuid (),
  teacher_id UUID not null references users (id),
  group_id UUID not null references groups (id),
  module_id UUID not null references modules (id),
  school_id UUID not null references schools (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW(),
  unique (teacher_id, group_id, module_id)
);

create table lessons (
  id UUID primary key default gen_random_uuid (),
  title VARCHAR(255) not null,
  content TEXT,
  file_url TEXT,
  teacher_id UUID references users (id),
  group_id UUID references groups (id),
  module_id UUID references modules (id),
  school_id UUID references schools (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table homeworks (
  id UUID primary key default gen_random_uuid (),
  title VARCHAR(255) not null,
  instructions TEXT,
  file_url TEXT,
  deadline TIMESTAMP not null,
  teacher_id UUID references users (id),
  group_id UUID references groups (id),
  module_id UUID references modules (id),
  school_id UUID references schools (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table homework_submissions (
  id UUID primary key default gen_random_uuid (),
  homework_id UUID not null references homeworks (id) on delete CASCADE,
  student_id UUID not null references users (id),
  file_url TEXT,
  comment TEXT,
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW(),
  unique (homework_id, student_id)
);

create table exams (
  id UUID primary key default gen_random_uuid (),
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

create table resources (
  id UUID primary key default gen_random_uuid (),
  title VARCHAR(255) not null,
  description TEXT,
  file_url TEXT not null,
  subject VARCHAR(255) not null,
  uploaded_by UUID references users (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table subjects (
  id UUID primary key default gen_random_uuid (),
  name VARCHAR(255) not null,
  user_id UUID not null references users (id),
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table tasks (
  id UUID primary key default gen_random_uuid (),
  title VARCHAR(255) not null,
  subject_id UUID references subjects (id),
  user_id UUID references users (id),
  date TIMESTAMP not null,
  status task_status default 'pending',
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table module_contents (
  id UUID primary key default gen_random_uuid (),
  module_id UUID references modules (id),
  content TEXT not null,
  analyzed BOOLEAN default false,
  raw_text TEXT,
  file_path TEXT,
  chunks JSONB default '[]',
  extracted_topics JSONB default '[]',
  ingestion_status ingestion_status default 'idle',
  ingestion_progress INTEGER default 0,
  metadata JSONB default '{}',
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table ai_planning_sessions (
  id UUID primary key default gen_random_uuid (),
  module_id UUID not null references modules (id),
  created_by UUID references users (id),
  total_hours INTEGER not null,
  session_duration INTEGER default 0,
  generated_plan JSONB,
  status planning_status default 'pending',
  assigned_groups JSONB default '[]',
  parameters JSONB default '{}',
  logs JSONB default '[]',
  error_message TEXT,
  allowed_durations JSONB default '[]',
  validated_sessions JSONB default '[]',
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);

create table seance_plans (
  id UUID primary key default gen_random_uuid (),
  module_id UUID references modules (id),
  group_id UUID references groups (id),
  title VARCHAR(255) not null,
  duration INTEGER not null,
  seance_number INTEGER,
  objectives JSONB default '[]',
  activities JSONB default '[]',
  resources JSONB default '[]',
  learning_outcomes JSONB default '[]',
  ai_generated BOOLEAN default false,
  ai_confidence NUMERIC(3, 2),
  date TIMESTAMP,
  validated BOOLEAN default false,
  created_at TIMESTAMP default NOW(),
  updated_at TIMESTAMP default NOW()
);