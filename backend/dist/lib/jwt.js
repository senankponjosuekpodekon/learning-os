"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signToken = signToken;
exports.verifyToken = verifyToken;
exports.signResetToken = signResetToken;
exports.verifyResetToken = verifyResetToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const secret = process.env.JWT_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "dev-secret-change-me";
function signToken(payload) {
    return jsonwebtoken_1.default.sign(payload, secret, { expiresIn: "7d" });
}
function verifyToken(token) {
    return jsonwebtoken_1.default.verify(token, secret);
}
function signResetToken(payload) {
    return jsonwebtoken_1.default.sign({ ...payload, type: "password-reset" }, secret, { expiresIn: "1h" });
}
function verifyResetToken(token) {
    return jsonwebtoken_1.default.verify(token, secret);
}
