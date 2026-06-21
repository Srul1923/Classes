# Ice Peaks Club — מערכת ניהול חוגים V2

מערכת ניהול חוגים עבור מועדון ספורט הקרח אייס פיקס חולון.
בנויה מאפס כהחלפה למערכת Base44.

---

## מבנה הפרויקט

```
ice-peaks-v2/
├── apps/
│   ├── api/          Express + TypeScript — API server
│   └── web/          React + Vite — ממשק ניהול
├── packages/
│   └── db/           Prisma schema + migrations + seed
├── scripts/
│   └── import/       ייבוא נתונים מ-Base44 (Phase 1)
└── docs/             מסמכי ארכיטקטורה
    ├── NEW_SYSTEM_ARCHITECTURE.md
    ├── DATABASE_SCHEMA.md
    ├── IMPORT_STRATEGY.md
    ├── MIGRATION_MAPPING.md
    └── BUILD_PHASES.md
```

---

## דרישות מקדימות

- Node.js 20+
- npm 10+
- PostgreSQL 16 (מקומי או Supabase)
- חשבון [Clerk](https://clerk.com) לאימות משתמשים

---

## התחלה מהירה

### 1. התקנת תלויות

```bash
npm install
```

### 2. הגדרת משתני סביבה

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

ערוך את קבצי `.env` והוסף:
- `DATABASE_URL` — כתובת PostgreSQL
- `CLERK_SECRET_KEY` + `CLERK_PUBLISHABLE_KEY` — מ-[dashboard.clerk.com](https://dashboard.clerk.com)
- `VITE_CLERK_PUBLISHABLE_KEY` — אותו publishable key בקובץ `apps/web/.env`

### 3. יצירת DB + הרצת migrations

```bash
npm run db:migrate:dev
```

### 4. Seed — טעינת דאטה לפיתוח

```bash
npm run db:seed
```

טוען:
- עונה 2025-2026
- 3 קבוצות (מתחילים, מתקדמים, בוגרים)
- 3 מאמנים
- 5 תלמידים עם אפוטרופוסים
- הרשמות, חיובים, תשלומים, שיעורים ונוכחות

### 5. הרצת שרתי הפיתוח

```bash
# API (port 3001)
npm run dev:api

# Web (port 5173) — בטרמינל נפרד
npm run dev:web
```

---

## פקודות שימושיות

```bash
# בדיקת types בכל הפרויקט
npm run typecheck

# Prisma Studio — ממשק גרפי ל-DB
npm run db:studio

# איפוס DB ו-seed מחדש
npm run db:reset && npm run db:seed

# בניית כל הפרויקט
npm run build
```

---

## שלבי הפיתוח

| שלב | תוכן | סטטוס |
|---|---|---|
| Phase 0 | Monorepo, DB, Auth, Seed | ✅ הושלם |
| Phase 1 | Import Engine (ייבוא מ-Base44) | 🔜 |
| Phase 2 | ניהול תלמידים, קבוצות, נוכחות | 🔜 |
| Phase 3 | תשלומים ויתרות | 🔜 |
| Phase 4 | לוח שיעורים | 🔜 |
| Phase 5 | שיעורי ניסיון | 🔜 |
| Phase 6 | טפסים ציבוריים | 🔜 |
| Phase 7 | דוחות | 🔜 |
| Phase 8 | אבטחה והגדרות | 🔜 |
| Phase 9 | Cutover מ-Base44 | 🔜 |

פרטים מלאים ב-[BUILD_PHASES.md](BUILD_PHASES.md).
