CREATE TABLE learning (
 account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 shop INTEGER NOT NULL,
 topic TEXT NOT NULL,
 value INTEGER NOT NULL,
 PRIMARY KEY(account,shop,topic)
);