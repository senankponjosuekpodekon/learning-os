"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMiddleware = authMiddleware;
exports.optionalAuthMiddleware = optionalAuthMiddleware;
const jwt_1 = require("../lib/jwt");
function readCookieToken(req) {
    const cookieHeader = req.headers.cookie || "";
    const cookie = cookieHeader
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("auth-token="));
    return cookie?.split("=").slice(1).join("=");
}
function authMiddleware(req, res, next) {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : readCookieToken(req);
    if (!token) {
        res.status(401).json({ error: "Missing token" });
        return;
    }
    try {
        req.user = (0, jwt_1.verifyToken)(token);
        next();
    }
    catch (err) {
        res.status(401).json({ error: "Invalid token" });
    }
}
function optionalAuthMiddleware(req, res, next) {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : readCookieToken(req);
    if (token) {
        try {
            req.user = (0, jwt_1.verifyToken)(token);
        }
        catch {
            // Token invalide : on continue sans user
        }
    }
    next();
}
