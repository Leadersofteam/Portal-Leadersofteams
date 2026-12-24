-- Cofa 20261224-ukryj-konta-testowe.sql: persony wracają dokładnie w stanie sprzed ukrycia.
START TRANSACTION;
UPDATE leader_profiles SET isVisible = 1 WHERE userId = 'cmt4xw2l60000pr01xjxqyo55';
UPDATE users SET handle = 'konrad-jaworowski' WHERE id = 'cmt4xw2l60000pr01xjxqyo55';
UPDATE users SET handle = 'alicja-kwiatkowska' WHERE id = 'cmt4xw5js0003pr01xgyw17zt';
UPDATE users SET handle = 'tomasz-stalmach' WHERE id = 'cmt4xw8p40006pr019laap3zq';
UPDATE users SET handle = 'ewa-brandys' WHERE id = 'cmt4xwb420009pr01obgeh1ee';
UPDATE users SET handle = 'michal-wisniowski' WHERE id = 'cmt4xwdg3000cpr01xm9lmvpx';
UPDATE social_posts SET deletedAt = NULL WHERE authorUserId = 'cmt4xw2l60000pr01xjxqyo55' AND deletedAt = '2026-12-24 20:00:00.000';
UPDATE threads SET hiddenAt = NULL WHERE authorUserId = 'cmt4xwdg3000cpr01xm9lmvpx' AND hiddenAt = '2026-12-24 20:00:00.000';
INSERT INTO `activity_items` (`id`, `actorId`, `type`, `subjectId`, `meta`, `createdAt`) VALUES ('cmt4y25q40002o6017c234x5u','cmt4xw2l60000pr01xjxqyo55','LISTING_PUBLISHED','cmt4y25ad000lpr01ngmd6s7b','{\"slug\": \"uporzadkuje-proces-sprzedazy-b2b-audyt-i-wdrozenie-w-30-dni-519000\", \"title\": \"Uporządkuję proces sprzedaży B2B — audyt i wdrożenie w 30 dni\"}','2026-08-22 22:22:50.237');
INSERT INTO `activity_items` (`id`, `actorId`, `type`, `subjectId`, `meta`, `createdAt`) VALUES ('cmt4y7sy9000go601v860h22q','cmt4xw2l60000pr01xjxqyo55','ANSWER_ACCEPTED','cmt4y7o9k001mpr01e9e1qgod','{\"threadId\": \"cmt4y7ldl001hpr013hksaq1n\", \"threadTitle\": \"Jak układacie follow-upy po pierwszej rozmowie z klientem B2B, żeby nie wyjść na nachalnych? Zespół 4 handlowców, cykl s\"}','2026-08-22 22:27:13.618');
INSERT INTO `activity_items` (`id`, `actorId`, `type`, `subjectId`, `meta`, `createdAt`) VALUES ('cmt4yf7am000io6016o8icidr','cmt4xw2l60000pr01xjxqyo55','LEVEL_ACHIEVED','cmt4yf73w00006pjd9qu9gyjn','{\"level\": 1}','2026-08-22 22:32:58.799');
INSERT INTO `activity_items` (`id`, `actorId`, `type`, `subjectId`, `meta`, `createdAt`) VALUES ('cmtic55uo0007pk01lkdi5swl','cmt4xw2l60000pr01xjxqyo55','ANSWER_ACCEPTED','cmtic4x9k000lls01pqf98382','{\"threadId\": \"cmtic3b8i000gls010jd4dv6e\", \"threadTitle\": \"Przejmuję zespół handlowy po poprzednim szefie — od czego zacząć pierwsze 30 dni?\"}','2026-09-01 07:18:05.280');
COMMIT;
