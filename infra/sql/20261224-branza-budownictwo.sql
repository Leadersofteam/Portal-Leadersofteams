-- Nowa branża „Budownictwo i instalacje” + jej grupa systemowa (to samo, co robi prisma/seed.ts, bez dotykania reszty).
-- Uruchamiać raz, po zgodzie właściciela. Ponowne uruchomienie niczego nie zmienia.
INSERT INTO industries (id, name, slug)
SELECT CONCAT('c', LEFT(REPLACE(UUID(), '-', ''), 24)), 'Budownictwo i instalacje', 'budownictwo-instalacje'
WHERE NOT EXISTS (SELECT 1 FROM industries WHERE slug = 'budownictwo-instalacje');
INSERT INTO `groups` (id, industryId, name, description, type, isSystem, createdAt, updatedAt)
SELECT CONCAT('c', LEFT(REPLACE(UUID(), '-', ''), 24)), i.id, i.name,
       CONCAT('Grupa branżowa: ', i.name, '. Dyskusje, case studies i pomysły.'), 'OPEN', 1, NOW(3), NOW(3)
FROM industries i
WHERE i.slug = 'budownictwo-instalacje'
  AND NOT EXISTS (SELECT 1 FROM `groups` g WHERE g.industryId = i.id AND g.isSystem = 1);
