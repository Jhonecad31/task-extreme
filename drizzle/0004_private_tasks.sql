CREATE TABLE vps_private_tasks (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL,
    due_date TEXT,
    version INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX vps_private_tasks_owner ON vps_private_tasks(owner_id, due_date);
