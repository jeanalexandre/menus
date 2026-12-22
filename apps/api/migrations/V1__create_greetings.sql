CREATE TABLE greetings (
  id serial PRIMARY KEY,
  message text NOT NULL
);

INSERT INTO greetings (message) VALUES ('Bonjour, la base de données répond.');
