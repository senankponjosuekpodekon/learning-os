"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const adminGenerate_1 = __importDefault(require("./routes/adminGenerate"));
const admin_1 = __importDefault(require("./routes/admin"));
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
const stripe_1 = __importStar(require("./routes/stripe"));
const submissions_1 = __importDefault(require("./routes/submissions"));
const support_1 = __importDefault(require("./routes/support"));
exports.app = (0, express_1.default)();
exports.app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || "*",
    credentials: true,
}));
// Stripe webhook : body brut requis pour vérifier la signature
exports.app.post("/api/stripe/webhook", express_1.default.raw({ type: "application/json" }), stripe_1.stripeWebhook);
exports.app.use(express_1.default.json());
exports.app.get("/health", (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
});
exports.app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
});
exports.app.use("/api/admin", admin_1.default);
exports.app.use("/api/admin", adminGenerate_1.default);
exports.app.use("/api/auth", auth_1.default);
exports.app.use("/api/catalog", catalog_1.default);
exports.app.use("/api/certificate", certificate_1.default);
exports.app.use("/api/companies", companies_1.default);
exports.app.use("/api/dashboard", dashboard_1.default);
exports.app.use("/api/entry-test", entryTest_1.default);
exports.app.use("/api/forum", forum_1.default);
exports.app.use("/api/internships", internships_1.default);
exports.app.use("/api/notifications", notifications_1.default);
exports.app.use("/api/offers", offers_1.default);
exports.app.use("/api/pedagogue", pedagogue_1.default);
exports.app.use("/api/public", public_1.default);
exports.app.use("/api/recruiter", recruiter_1.default);
exports.app.use("/api/reviewer", reviewer_1.default);
exports.app.use("/api/reviews", reviews_1.default);
exports.app.use("/api/stripe", stripe_1.default);
exports.app.use("/api/submissions", submissions_1.default);
exports.app.use("/api/support", support_1.default);
