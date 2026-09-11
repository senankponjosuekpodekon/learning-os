import "dotenv/config"
import express from "express"
import cors from "cors"
import helmet from "helmet"
import compression from "compression"
import adminGenerateRouter from "./routes/adminGenerate"
import adminRouter from "./routes/admin"
import authRouter from "./routes/auth"
import catalogRouter from "./routes/catalog"
import certificateRouter from "./routes/certificate"
import companiesRouter from "./routes/companies"
import dashboardRouter from "./routes/dashboard"
import entryTestRouter from "./routes/entryTest"
import forumRouter from "./routes/forum"
import internshipsRouter from "./routes/internships"
import notificationsRouter from "./routes/notifications"
import offersRouter from "./routes/offers"
import pedagogueRouter from "./routes/pedagogue"
import publicRouter from "./routes/public"
import recruiterRouter from "./routes/recruiter"
import reviewerRouter from "./routes/reviewer"
import reviewsRouter from "./routes/reviews"
import stripeRouter, { stripeWebhook } from "./routes/stripe"
import submissionsRouter from "./routes/submissions"
import supportRouter from "./routes/support"

export const app = express()

const allowedOrigin = process.env.FRONTEND_URL

app.use(helmet())
app.disable("x-powered-by")
app.set("trust proxy", 1)

app.use(
  cors({
    origin: (origin, callback) => {
      if (!allowedOrigin) return callback(null, true)
      if (!origin) return callback(null, true)
      if (allowedOrigin === origin) return callback(null, true)
      return callback(null, false)
    },
    credentials: true,
  })
)

// Stripe webhook : body brut requis pour vérifier la signature
app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), stripeWebhook)

app.use(compression())
app.use(express.json({ limit: "1mb" }))

app.get("/health", (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() })
})

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() })
})

app.use("/api/admin", adminRouter)
app.use("/api/admin", adminGenerateRouter)
app.use("/api/auth", authRouter)
app.use("/api/catalog", catalogRouter)
app.use("/api/certificate", certificateRouter)
app.use("/api/companies", companiesRouter)
app.use("/api/dashboard", dashboardRouter)
app.use("/api/entry-test", entryTestRouter)
app.use("/api/forum", forumRouter)
app.use("/api/internships", internshipsRouter)
app.use("/api/notifications", notificationsRouter)
app.use("/api/offers", offersRouter)
app.use("/api/pedagogue", pedagogueRouter)
app.use("/api/public", publicRouter)
app.use("/api/recruiter", recruiterRouter)
app.use("/api/reviewer", reviewerRouter)
app.use("/api/reviews", reviewsRouter)
app.use("/api/stripe", stripeRouter)
app.use("/api/submissions", submissionsRouter)
app.use("/api/support", supportRouter)
