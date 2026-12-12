# תמונות חנות לשלושת המשחקים

`compose.js` לוקח את צילומי המסך האמיתיים של האפליקציות (נוצרים מ-`mobile/scripts/e2e-web.js <dist> <תיקייה>`; לאמת או חובה מ-`todshots.js`)
ומרכיב מכל אחד תמונת חנות: רקע בצבעי המותג, כותרת בעברית, והמסך עצמו בלי שינוי.

- אייפון: 1206x2622 (המשבצת "iPhone with Dynamic Island" ב-App Store Connect)
- אנדרואיד: 1080x1920
- התוצאה נשמרת ב-`mobile/store/v1.1/` בכל ריפו.
- דורש: Playwright גלובלי (`PLAYWRIGHT=$(npm root -g)/playwright`) ו-`npm i @fontsource/rubik` בתיקייה הזאת.
