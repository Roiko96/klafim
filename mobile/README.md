# הקלפים · האפליקציה

אפליקציית Expo (React Native) לאייפון ולאנדרואיד. אותו משחק ואותם קלפים כמו באתר, בלי שרת ובלי חשבונות.

- הקלפים והמנוע מועתקים מהאתר: `node scripts/sync-data.js` (ו-`--check` לוודא שהעותק זהה).
- בדיקות: `npm run verify` (נתונים, טיפוסים, jest) ו-`npm run e2e` (ייצוא לדפדפן + Playwright).
- צילומי מסך לחנויות: `node scripts/e2e-web.js /tmp/klafim-web store` (iPhone 1206x2622, אנדרואיד 1080x2340; רק מרמה 1, בדיוק מה שרואים באפליקציה).
- מזהים: `com.roikodev.klafim` בשתי החנויות. גרסה ומספר build זהים באפל ובגוגל, ב-`app.json`.
- build רץ רק כשרועי מחליט, דרך בלוק בשרת (`eas build`).
