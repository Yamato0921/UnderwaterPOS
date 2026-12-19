CREATE TABLE google_accounts(account INTEGER PRIMARY KEY REFERENCES accounts(id),sub TEXT NOT NULL UNIQUE,email TEXT NOT NULL);
CREATE TABLE verified_addresses(account INTEGER PRIMARY KEY REFERENCES accounts(id),email TEXT NOT NULL COLLATE NOCASE UNIQUE);
CREATE TABLE email_codes(account INTEGER NOT NULL REFERENCES accounts(id),purpose TEXT NOT NULL,email TEXT NOT NULL,hash TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL,PRIMARY KEY(account,purpose));
CREATE TRIGGER changed_address AFTER UPDATE OF email ON profiles WHEN OLD.email IS NOT NEW.email BEGIN
 DELETE FROM verified_addresses WHERE account=NEW.account;
 DELETE FROM email_codes WHERE account=NEW.account;
END;
CREATE TRIGGER changed_password AFTER UPDATE OF password_hash ON accounts BEGIN
 DELETE FROM email_codes WHERE account=NEW.id;
END;
CREATE UNIQUE INDEX invite_code ON invites(code) WHERE code IS NOT NULL;
