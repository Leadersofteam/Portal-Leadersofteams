-- Ukrycie pięciu person testowych z wyprawy (wyprawa/KONTA.md) razem z ocenami. Zgoda Macieja 24.12: „Wdróż całość … 5 kont testowych ukrytych”.
-- NIC nie kasuje kont, ocen, punktów ani zleceń. Cofnięcie: 20261224-cofnij-ukrycie-kont-testowych.sql.
-- Oceny znikają same: profil Lidera pokazuje je tylko, gdy jest widoczny, a strumień realizacji pomija ukrytych od 24.12.
-- Nie zdejmuj publishedAt z ocen: worker (publishDueReviews) opublikowałby je ponownie i przyznał punkty drugi raz.
START TRANSACTION;
-- Profil Konrada i jego usługa.
UPDATE leader_profiles SET isVisible = 0 WHERE userId = 'cmt4xw2l60000pr01xjxqyo55';
-- Bez uchwytu 404 dają /profil/<nazwa>, /firmy/<id> firm bez innego publicznego członka i ich zakończone zlecenia z ocenami.
-- Uchwyt odtworzy się sam, gdy to konto opublikuje wpis albo ktoś je zaobserwuje — nie używaj person, dopóki są ukryte.
UPDATE users SET handle = NULL WHERE id IN ('cmt4xw2l60000pr01xjxqyo55','cmt4xw5js0003pr01xgyw17zt','cmt4xw8p40006pr019laap3zq','cmt4xwb420009pr01obgeh1ee','cmt4xwdg3000cpr01xm9lmvpx');
-- Stała data = znacznik dla cofnięcia. Treść wpisów zostaje (zwykłe usunięcie w Portalu ją czyści).
UPDATE social_posts SET deletedAt = '2026-12-24 20:00:00.000' WHERE authorUserId = 'cmt4xw2l60000pr01xjxqyo55' AND deletedAt IS NULL;
UPDATE threads SET hiddenAt = '2026-12-24 20:00:00.000' WHERE authorUserId = 'cmt4xwdg3000cpr01xm9lmvpx' AND hiddenAt IS NULL;
-- Wiersze strumienia inne niż wpisy (szczebel, usługa, uznane odpowiedzi) nie mają znacznika ukrycia; kopia jest w pliku cofnięcia.
DELETE FROM activity_items WHERE actorId = 'cmt4xw2l60000pr01xjxqyo55' AND type <> 'SOCIAL_POST_PUBLISHED';
COMMIT;
