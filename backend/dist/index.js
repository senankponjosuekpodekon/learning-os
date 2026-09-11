"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const auth_1 = __importDefault(require("./routes/auth"));
const catalog_1 = __importDefault(require("./routes/catalog"));
const certificate_1 = __importDefault(require("./routes/certificate"));
const companies_1 = __importDefault(require("./routes/companies"));
const dashboard_1 = __importDefault(require("./routes/dashboard"));
const entryTest_1 = __importDefault(require("./routes/entryTest"));
const forum_1 = __importDefault(require("./routes/forum"));
const internships_1 = __importDefault(require("./routes/internships"));
const notifications_1 = __importDefault(require("./routes/notifications"));
const offers_1 = __importDefault(require("./routes/offers"));
const pedagogue_1 = __importDefault(require("./routes/pedagogue"));
const public_1 = __importDefault(require("./routes/public"));
const recruiter_1 = __importDefault(require("./routes/recruiter"));
const reviewer_1 = __importDefault(require("./routes/reviewer"));
const reviews_1 = __importDefault(require("./routes/reviews"));
const submissions_1 = __importDefault(require("./routes/submissions"));
const support_1 = __importDefault(require("./routes/support"));
const logger_1 = require("./lib/logger");
const app = (0, express_1.default)();
app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || "*",
    credentials: true,
}));
app.use(express_1.default.json());
app.get("/health", (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
});
app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
});
app.use("/api/auth", auth_1.default);
app.use("/api/catalog", catalog_1.default);
app.use("/api/certificate", certificate_1.default);
app.use("/api/companies", companies_1.default);
app.use("/api/dashboard", dashboard_1.default);
app.use("/api/entry-test", entryTest_1.default);
app.use("/api/forum", forum_1.default);
app.use("/api/internships", internships_1.default);
app.use("/api/notifications", notifications_1.default);
app.use("/api/offers", offers_1.default);
app.use("/api/pedagogue", pedagogue_1.default);
app.use("/api/public", public_1.default);
app.use("/api/recruiter", recruiter_1.default);
app.use("/api/reviewer", reviewer_1.default);
app.use("/api/reviews", reviews_1.default);
app.use("/api/submissions", submissions_1.default);
app.use("/api/support", support_1.default);
const port = Number(process.env.PORT) || 3000;
app.listen(port, "0.0.0.0", () => {
    logger_1.logger.info("[backend] started", { port, env: process.env.NODE_ENV });
});
