# 💰 ReimburseFlow — Reimbursement Management System

A full-stack reimbursement management system with multi-level approval workflows, OCR receipt scanning, and multi-currency support.

## ✨ Features

### Authentication & Company Setup
- **Auto-provisioning**: On signup, a new Company + Admin user are created automatically
- **Country-based currency**: Company's base currency is auto-set from selected country
- **Role-based access**: Admin, Manager, Employee with granular permissions

### Expense Management
- Submit expense claims with amount, category, description, date
- **Multi-currency support**: Expenses in any currency, auto-converted to company's base currency
- **OCR Receipt Scanning**: Upload a receipt image → fields auto-populated via Tesseract.js
- View expense history with status tracking (Draft → Submitted → In Review → Approved/Rejected)

### Approval Workflows
- **Manager-first approval**: Toggle to require direct manager approval before other steps
- **Sequential flow**: Step-by-step approval (Manager → Finance → Director)
- **Percentage rule**: e.g., If 60% of approvers approve → expense approved
- **Specific approver rule**: e.g., If CFO approves → auto-approved
- **Hybrid rule**: Combine sequential + percentage + auto-approver
- Approve/reject with comments, full audit trail

### Admin Dashboard
- Create & manage employees and managers
- Assign/change roles and manager relationships
- Configure approval rules with visual step builder
- View all company expenses and override approvals

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 19 + Vite |
| **Backend** | Node.js + Express |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | JWT (JSON Web Tokens) |
| **OCR** | Tesseract.js |
| **APIs** | RestCountries, ExchangeRate API |
| **Styling** | Custom CSS (dark theme, glassmorphism) |

## 🚀 Setup & Run

### Prerequisites
- Node.js 18+
- Supabase account (free tier works) — [supabase.com](https://supabase.com)

### 1. Clone & Install
```bash
git clone https://github.com/princemalaviya153/reimbursement-management.git
cd reimbursement-management

# Install backend
cd server
npm install

# Install frontend
cd ../client
npm install
```

### 2. Setup Supabase
1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** → paste contents of `server/config/migration.sql` → Run
3. Go to **Settings → API** → copy the **URL** and **service_role key**

Edit `server/.env`:
```env
PORT=5000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
JWT_SECRET=your_secret_key
```

### 3. Run
```bash
# Terminal 1 — Backend
cd server
npm run dev

# Terminal 2 — Frontend
cd client
npm run dev
```

Open http://localhost:5173

## 📁 Project Structure
```
├── client/                  # React Frontend (Vite)
│   ├── src/
│   │   ├── components/      # Sidebar
│   │   ├── context/         # AuthContext
│   │   ├── pages/           # All page components
│   │   ├── utils/           # API utility
│   │   ├── App.jsx          # Main router
│   │   └── index.css        # Design system
│   └── vite.config.js
├── server/                  # Node.js Backend (Express)
│   ├── config/              # Supabase client + migration SQL
│   ├── middleware/           # JWT auth middleware
│   ├── routes/              # API endpoints
│   ├── services/            # Business logic
│   │   ├── approvalEngine.js
│   │   ├── currencyService.js
│   │   └── ocrService.js
│   └── index.js             # Server entry
└── README.md
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Create company + admin |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user info |
| GET/POST/PUT/DELETE | `/api/users` | User CRUD (admin) |
| GET/POST | `/api/expenses` | Expense CRUD |
| PUT | `/api/expenses/:id/submit` | Submit for approval |
| POST | `/api/expenses/ocr` | OCR receipt scan |
| GET | `/api/expenses/stats/summary` | Dashboard stats |
| GET/POST/PUT | `/api/approvals/rules` | Approval rule config |
| GET | `/api/approvals/pending` | Pending approvals |
| POST | `/api/approvals/:expenseId` | Approve/reject |
| GET | `/api/currency/countries` | Country list |
| GET | `/api/currency/convert` | Currency conversion |

## 👥 Team

Built for hackathon virtual round.
