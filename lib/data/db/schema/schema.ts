export const SQLITE_SCHEMA_STATEMENTS = [
  `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    password_hash TEXT,
    password_updated_at TEXT,
    nickname TEXT,
    avatar_url TEXT,
    locale TEXT NOT NULL,
    timezone TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS health_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    age INTEGER,
    sex TEXT,
    height_cm REAL,
    weight_kg REAL,
    goal TEXT,
    activity_level TEXT,
    diet_preference TEXT,
    allergies_json TEXT NOT NULL DEFAULT '[]',
    avoid_foods_json TEXT NOT NULL DEFAULT '[]',
    health_tags_json TEXT NOT NULL DEFAULT '[]',
    daily_calorie_target REAL,
    notes TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS profile_versions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    profile_version INTEGER NOT NULL,
    profile_snapshot_json TEXT NOT NULL,
    source TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS meal_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    log_date TEXT NOT NULL,
    meal_type TEXT NOT NULL,
    meal_text TEXT NOT NULL,
    source TEXT NOT NULL,
    analysis_confidence TEXT,
    estimated_calories REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fiber_g REAL,
    sodium_mg REAL,
    confirmed_by_user INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS meal_log_items (
    id TEXT PRIMARY KEY,
    meal_log_id TEXT NOT NULL,
    food_name TEXT NOT NULL,
    food_code TEXT,
    amount_text TEXT NOT NULL,
    estimated_amount_value REAL,
    estimated_amount_unit TEXT,
    cooking_method TEXT,
    calories REAL,
    protein_g REAL,
    fat_g REAL,
    carbs_g REAL,
    fiber_g REAL,
    sodium_mg REAL,
    confidence REAL,
    matched_source TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (meal_log_id) REFERENCES meal_logs(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS meal_plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plan_type TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    goal TEXT,
    constraints_json TEXT NOT NULL DEFAULT '{}',
    daily_calorie_target REAL,
    daily_protein_target REAL,
    plan_status TEXT NOT NULL,
    source TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS meal_plan_days (
    id TEXT PRIMARY KEY,
    meal_plan_id TEXT NOT NULL,
    plan_date TEXT NOT NULL,
    breakfast_json TEXT,
    lunch_json TEXT,
    dinner_json TEXT,
    snack_json TEXT,
    daily_estimated_calories REAL,
    daily_estimated_protein_g REAL,
    notes TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (meal_plan_id) REFERENCES meal_plans(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS daily_summaries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    summary_date TEXT NOT NULL,
    total_calories REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fiber_g REAL,
    sodium_mg REAL,
    highlights_json TEXT NOT NULL DEFAULT '[]',
    issues_json TEXT NOT NULL DEFAULT '[]',
    next_actions_json TEXT NOT NULL DEFAULT '[]',
    summary_text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS weekly_reviews (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    week_start_date TEXT NOT NULL,
    week_end_date TEXT NOT NULL,
    review_text TEXT NOT NULL,
    trend_json TEXT NOT NULL DEFAULT '{}',
    issues_json TEXT NOT NULL DEFAULT '[]',
    next_actions_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS strategy_preferences (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    prefers_short_answers INTEGER NOT NULL DEFAULT 0,
    prefers_simple_meals INTEGER NOT NULL DEFAULT 0,
    budget_sensitive INTEGER NOT NULL DEFAULT 0,
    prefers_takeout_solutions INTEGER NOT NULL DEFAULT 0,
    preferred_meal_style TEXT,
    dislikes_strict_control INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS agent_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT,
    session_status TEXT NOT NULL,
    current_intent TEXT,
    current_state TEXT,
    last_user_message TEXT,
    last_agent_response TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS agent_long_term_memory (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    memory_key TEXT NOT NULL,
    memory_value_json TEXT NOT NULL,
    expires_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE CASCADE,
    UNIQUE (session_id, memory_key)
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS auth_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS agent_messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS rule_evaluation_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    session_id TEXT,
    task_type TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    input_snapshot_json TEXT NOT NULL,
    risk_flags_json TEXT NOT NULL DEFAULT '[]',
    severity TEXT,
    warnings_json TEXT NOT NULL DEFAULT '[]',
    adjustments_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS tool_call_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    session_id TEXT,
    tool_name TEXT NOT NULL,
    trace_id TEXT NOT NULL,
    request_json TEXT NOT NULL,
    response_json TEXT NOT NULL,
    success INTEGER NOT NULL,
    error_code TEXT,
    latency_ms INTEGER,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL
  );
  `,
  "CREATE INDEX IF NOT EXISTS idx_health_profiles_user_id ON health_profiles(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_profile_versions_user_id ON profile_versions(user_id, profile_version DESC);",
  "CREATE INDEX IF NOT EXISTS idx_meal_logs_user_date ON meal_logs(user_id, log_date DESC);",
  "CREATE INDEX IF NOT EXISTS idx_meal_log_items_meal_log_id ON meal_log_items(meal_log_id);",
  "CREATE INDEX IF NOT EXISTS idx_meal_plans_user_date ON meal_plans(user_id, start_date DESC);",
  "CREATE INDEX IF NOT EXISTS idx_meal_plan_days_plan_id ON meal_plan_days(meal_plan_id, plan_date);",
  "CREATE INDEX IF NOT EXISTS idx_daily_summaries_user_date ON daily_summaries(user_id, summary_date DESC);",
  "CREATE INDEX IF NOT EXISTS idx_weekly_reviews_user_date ON weekly_reviews(user_id, week_start_date DESC);",
  "CREATE INDEX IF NOT EXISTS idx_agent_sessions_user_id ON agent_sessions(user_id, updated_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_agent_long_term_memory_session_id ON agent_long_term_memory(session_id, updated_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions(user_id, expires_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions(expires_at);",
  "CREATE INDEX IF NOT EXISTS idx_agent_messages_session_id ON agent_messages(session_id, created_at ASC);",
  "CREATE INDEX IF NOT EXISTS idx_rule_logs_user_id ON rule_evaluation_logs(user_id, created_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_tool_logs_user_id ON tool_call_logs(user_id, created_at DESC);",
] as const;
