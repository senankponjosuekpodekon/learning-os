"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PLANS = exports.stripe = void 0;
const stripe_1 = __importDefault(require("stripe"));
const stripeKey = process.env.STRIPE_SECRET_KEY;
exports.stripe = stripeKey
    ? new stripe_1.default(stripeKey, { apiVersion: "2025-02-24.acacia" })
    : undefined;
exports.PLANS = {
    MONTHLY: {
        name: "Learning OS — Accès mensuel",
        priceId: process.env.STRIPE_PRICE_MONTHLY ?? "",
        amount: 4900, // 49 €
        interval: "month",
    },
    ANNUAL: {
        name: "Learning OS — Accès annuel",
        priceId: process.env.STRIPE_PRICE_ANNUAL ?? "",
        amount: 39900, // 399 €
        interval: "year",
    },
};
