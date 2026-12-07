CREATE TABLE chat_budget (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hour INTEGER NOT NULL,
  requests INTEGER NOT NULL
);
