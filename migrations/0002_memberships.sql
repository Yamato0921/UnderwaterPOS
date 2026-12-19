CREATE TABLE profiles(account INTEGER PRIMARY KEY REFERENCES accounts(id),email TEXT COLLATE NOCASE UNIQUE);
CREATE TABLE members(
 shop INTEGER NOT NULL,account INTEGER NOT NULL REFERENCES accounts(id),
 role TEXT NOT NULL CHECK(role IN ('admin','mesero','cajero')),
 owner INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(shop,account)
);
CREATE UNIQUE INDEX proprietor ON members(shop) WHERE owner=1;
UPDATE audit SET subject=json_set(subject,'$.shop',0)
 WHERE operation IN ('login','logout','login-failed','create-user','edit-user')
 AND json_valid(subject) AND NOT EXISTS(SELECT 1 FROM events WHERE json_extract(payload,'$.type')='shop' AND json_extract(payload,'$.data.id')>0);
CREATE TABLE invites(
 id INTEGER PRIMARY KEY,shop INTEGER NOT NULL,sender INTEGER NOT NULL REFERENCES accounts(id),
 recipient INTEGER REFERENCES accounts(id),email TEXT COLLATE NOCASE,code TEXT,
 role TEXT NOT NULL,expires INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending'
);
INSERT INTO members(shop,account,role,owner)
SELECT shops.shop,a.id,a.role,a.id=(SELECT min(id) FROM accounts WHERE role='admin' AND enabled=1)
FROM accounts a CROSS JOIN (SELECT 0 shop UNION SELECT json_extract(payload,'$.data.id') FROM events WHERE json_extract(payload,'$.type')='shop') shops;
